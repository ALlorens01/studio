
"use client";

import { useMemo, useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Project, User, AppNotification, UserProfile } from '@/lib/types';
import { isThisMonth, parseISO, format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { notificationsStore, markNotificationAsRead } from '@/lib/notifications';
import { Button } from '@/components/ui/button';
import { Bell, FilePlus, Eye, AlertOctagon, Archive, Loader2, Trash2, Users2, ShieldAlert, PlusCircle, UserCog, X, Zap } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs, onSnapshot, Query, where, doc, setDoc, writeBatch, getDoc } from 'firebase/firestore';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { deleteDocumentNonBlocking, setDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';
import AddSalespersonDialog from './add-salesperson-dialog';
import ReassignProjectsDialog from './reassign-projects-dialog';
import DataProvider from './data-provider';
import { Input } from './ui/input';


type ReportingViewProps = {
  onNavigateToProject: (projectId: string) => void;
  currentUserProfile: UserProfile;
  salesTeam: User[];
  projects: Project[];
  areProjectsLoading: boolean;
};


export default function ReportingView({ onNavigateToProject, currentUserProfile, salesTeam, projects, areProjectsLoading }: ReportingViewProps) {
  const firestore = useFirestore();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isAddSalespersonDialogOpen, setAddSalespersonDialogOpen] = useState(false);
  const [isReassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [impersonatedUser, setImpersonatedUser] = useState<UserProfile | null>(null);
  const [resetConfirmationText, setResetConfirmationText] = useState('');
  const [isResetting, setIsResetting] = useState(false);


  
  const { toast } = useToast();

  useEffect(() => {
    const sub = notificationsStore.subscribe(setNotifications);
    return () => sub.unsubscribe();
  }, []);

  const isManager = currentUserProfile.role === 'manager';

  const projectsForReview = useMemo(() => {
      return projects
        .filter(p => p.status === 'REVISION_GERENCIAL')
        .sort((a, b) => parseISO(b.creationDate).getTime() - parseISO(a.creationDate).getTime());
  }, [projects]);
  
  const frozenPipelineProjects = useMemo(() => {
    return projects
      .filter(p => p.status === 'Closed (Lost)' && p.futureRecontactDate)
      .sort((a, b) => parseISO(a.futureRecontactDate!).getTime() - parseISO(b.futureRecontactDate!).getTime());
  }, [projects]);

  const unreadSyncRequests = notifications.filter(n => !n.read && n.type === 'sync_request');
  const unreadNewProjects = notifications.filter(n => !n.read && n.type === 'new_project');
  
  const salesReport = useMemo(() => {
    if (projects.length === 0 || salesTeam.length === 0) return [];

    return salesTeam.map(st => {
      const userProjects = projects.filter(p => p.assignedTo.id === st.id);
      const quotesThisMonth = userProjects.filter(p => p.quoteSentDate && isThisMonth(parseISO(p.quoteSentDate))).length;
      const closedProjects = userProjects.filter(p => p.status === 'Approved' || p.status === 'Closed (Lost)');
      const wonProjects = closedProjects.filter(p => p.status === 'Approved').length;
      const closingRatio = closedProjects.length > 0 ? (wonProjects / closedProjects.length) * 100 : 0;

      return {
        user: st,
        totalQuotes: quotesThisMonth,
        closingRatio: parseFloat(closingRatio.toFixed(2)),
        projectCount: userProjects.length,
        projects: userProjects,
      };
    }).sort((a, b) => a.user.name.localeCompare(b.user.name));
  }, [projects, salesTeam]);


  const handleMarkAsRead = (id: string) => {
    markNotificationAsRead(id);
  }
  
  const handleViewProject = (notification: AppNotification) => {
    handleMarkAsRead(notification.id);
    onNavigateToProject(notification.projectId);
  };

  const handleDeleteUserClick = (user: User, projectCount: number) => {
      setUserToDelete(user);
      if (projectCount > 0) {
          setReassignDialogOpen(true);
      } else {
          // Trigger the simple alert dialog for users with no projects
          document.getElementById(`delete-trigger-${user.id}`)?.click();
      }
  };

  const handleSimpleDeleteUser = (userId: string) => {
    if (!firestore) return;
    const userRef = doc(firestore, 'users', userId);
    deleteDocumentNonBlocking(userRef);
    toast({
      title: 'Vendedor Eliminado',
      description: 'El usuario ha sido eliminado del sistema.',
    });
  };

  const handleReassignmentAndDelete = async (reassignments: Map<string, string>) => {
    if (!firestore || !userToDelete) return;

    const batch = writeBatch(firestore);

    // 1. Update all the projects
    reassignments.forEach((newOwnerId, projectId) => {
      const projectRef = doc(firestore, 'projects', projectId);
      const newOwner = salesTeam.find(u => u.id === newOwnerId);
      if (newOwner) {
        batch.update(projectRef, { assignedTo: newOwner });
      }
    });

    // 2. Delete the user
    const userRef = doc(firestore, 'users', userToDelete.id);
    batch.delete(userRef);

    try {
      await batch.commit();
      toast({
        title: 'Operación Exitosa',
        description: `Los proyectos han sido reasignados y ${userToDelete.name} ha sido eliminado.`,
      });
    } catch (e) {
      console.error("Failed to reassign and delete:", e);
      toast({
        variant: 'destructive',
        title: 'Error en la Operación',
        description: 'No se pudo completar la reasignación y eliminación. Por favor, inténtelo de nuevo.',
      });
    }

    setReassignDialogOpen(false);
    setUserToDelete(null);
  };

  const handleAddSalesperson = (salesperson: Omit<UserProfile, 'uid' | 'role'> & {uid: string}) => {
    if (!firestore) return;
    const userDocRef = doc(firestore, 'users', salesperson.uid);
    const newUserProfile: UserProfile = {
      ...salesperson,
      role: 'sales',
      photoURL: salesperson.photoURL || `https://i.pravatar.cc/40?u=${salesperson.uid}`,
    };
    setDocumentNonBlocking(userDocRef, newUserProfile);
    toast({
        title: 'Vendedor Añadido',
        description: `${salesperson.displayName} ha sido añadido al equipo.`,
    });
    setAddSalespersonDialogOpen(false);
  };

  const handleImpersonate = (user: User) => {
    const fullProfile = salesReport.find(r => r.user.id === user.id);
    if(fullProfile) {
        const profileToImpersonate: UserProfile = {
            uid: fullProfile.user.id,
            displayName: fullProfile.user.name,
            photoURL: fullProfile.user.avatarUrl,
            role: 'sales',
            // We might not have email, so we create a placeholder
            email: `${fullProfile.user.name.split(' ').join('.').toLowerCase()}@ciclo.pro`
        }
        setImpersonatedUser(profileToImpersonate);
    }
  };
  
    const handleResetApp = async () => {
    if (!firestore) return;
    setIsResetting(true);

    try {
      const batch = writeBatch(firestore);

      // Delete all projects
      const projectsSnapshot = await getDocs(collection(firestore, 'projects'));
      projectsSnapshot.forEach(doc => batch.delete(doc.ref));

      // Delete all salespeople (users with role 'sales')
      const q = query(collection(firestore, 'users'), where('role', '==', 'sales'));
      const usersSnapshot = await getDocs(q);
      usersSnapshot.forEach(doc => batch.delete(doc.ref));

      await batch.commit();
      
      toast({
        title: 'Aplicación Reiniciada',
        description: 'Todos los proyectos y vendedores han sido eliminados.',
      });
    } catch (e) {
      console.error('Error resetting app:', e);
      toast({
        variant: 'destructive',
        title: 'Error al Reiniciar',
        description: 'No se pudo completar el reinicio. Por favor, inténtelo de nuevo.',
      });
    } finally {
      setIsResetting(false);
      setResetConfirmationText('');
      // The parent DataProvider will update the state automatically via snapshots
    }
  };


  if (impersonatedUser) {
    return (
      <div className="relative">
        <div className="absolute top-0 left-0 right-0 z-50 p-2 bg-yellow-400 text-black text-center text-sm flex items-center justify-center gap-4">
          <UserCog className="h-5 w-5" />
          <span>
            Viendo como <span className="font-semibold">{impersonatedUser.displayName}</span>
          </span>
          <Button variant="outline" size="sm" className="h-auto px-2 py-1 text-xs" onClick={() => setImpersonatedUser(null)}>
            <X className="h-3 w-3 mr-1" /> Volver a mi vista de Gerente
          </Button>
        </div>
        <div className="pt-12">
            <DataProvider userProfile={impersonatedUser} />
        </div>
      </div>
    );
  }

  if (areProjectsLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isManager) {
    return null; // Should not happen if routing is correct, but as a safeguard.
  }

  return (
    <TooltipProvider>
    <div className="space-y-8">
       <Card className="border-orange-500 bg-orange-50">
        <CardHeader>
          <CardTitle className="font-headline text-3xl text-orange-800 flex items-center gap-3"><AlertOctagon /> Cola de Revisión Gerencial</CardTitle>
          <CardDescription className="text-orange-700">
            Los siguientes proyectos requieren su revisión para asignar una prioridad y continuar con el proceso de cotización.
          </CardDescription>
        </CardHeader>
        <CardContent>
            {projectsForReview.length > 0 ? (
                 <div className="space-y-4">
                      {projectsForReview.map(project => (
                          <div key={project.id} className="flex items-center justify-between p-3 bg-orange-100/70 rounded-lg">
                              <div>
                                  <p className="font-semibold text-orange-900">{project.quoteTitle}</p>
                                  <p className="text-sm text-orange-800">
                                      {project.clientName} - Asignado a {project.assignedTo.name} - Creado {formatDistanceToNow(parseISO(project.creationDate), { addSuffix: true, locale: es })}
                                  </p>
                              </div>
                               <Button onClick={() => onNavigateToProject(project.id)} variant="outline" className="bg-orange-100 border-orange-500 text-orange-600 hover:bg-orange-200/50">
                                <Eye className="mr-2 h-4 w-4" />
                                Revisar y Asignar Prioridad
                              </Button>
                          </div>
                      ))}
                  </div>
            ) : (
                <p className="text-center text-muted-foreground py-4">No hay proyectos pendientes de revisión.</p>
            )}
        </CardContent>
      </Card>

      {unreadSyncRequests.length > 0 && (
          <Alert variant="destructive" className="bg-primary/10 border-primary/50 text-primary">
              <Bell className="h-4 w-4 !text-primary" />
              <AlertTitle className="font-headline text-lg text-primary">Nuevas Solicitudes de Sincronización</AlertTitle>
              <AlertDescription>
                  <div className="space-y-4 mt-2">
                      {unreadSyncRequests.map(notification => (
                          <div key={notification.id} className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
                              <div>
                                  <p className="font-semibold">{notification.message}</p>
                                  <p className="text-sm text-primary/80">
                                      Solicitado por {notification.requestor.name} - {formatDistanceToNow(parseISO(notification.date), { addSuffix: true, locale: es })}
                                  </p>
                              </div>
                              <Button onClick={() => handleMarkAsRead(notification.id)} variant="outline" className="bg-transparent border-primary text-primary hover:bg-primary/20">Marcar como leído</Button>
                          </div>
                      ))}
                  </div>
              </AlertDescription>
          </Alert>
      )}

      {unreadNewProjects.length > 0 && (
          <Alert className="bg-blue-50 border-blue-200">
              <FilePlus className="h-4 w-4 !text-blue-600" />
              <AlertTitle className="font-headline text-lg text-blue-700">Notificaciones de Proyectos</AlertTitle>
              <AlertDescription>
                  <div className="space-y-4 mt-2">
                      {unreadNewProjects.map(notification => (
                          <div key={notification.id} className="flex items-center justify-between p-3 bg-blue-100/70 rounded-lg">
                              <div>
                                  <p className="font-semibold text-blue-800">{notification.message}</p>
                                  <p className="text-sm text-blue-600">
                                      Creado por {notification.requestor.name} - {formatDistanceToNow(parseISO(notification.date), { addSuffix: true, locale: es })}
                                  </p>
                              </div>
                               <Button onClick={() => handleViewProject(notification)} variant="outline" className="bg-blue-100 border-blue-500 text-blue-600 hover:bg-blue-200/50">
                                <Eye className="mr-2 h-4 w-4" />
                                Ver Proyecto
                              </Button>
                          </div>
                      ))}
                  </div>
              </AlertDescription>
          </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-headline text-3xl flex items-center gap-3"><Users2 /> Gestión de Vendedores</CardTitle>
              <CardDescription>
                Supervisar y gestionar el equipo de ventas. Los vendedores solo pueden ser eliminados si no tienen proyectos asignados.
              </CardDescription>
            </div>
            <Button onClick={() => setAddSalespersonDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Añadir Vendedor
            </Button>
        </CardHeader>
        <CardContent>
            {salesReport.length > 0 ? (
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Vendedor</TableHead>
                    <TableHead>Proyectos Asignados</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {salesReport.map(({ user, projectCount }) => (
                    <TableRow key={user.id}>
                        <TableCell>
                        <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                            <AvatarImage src={user.avatarUrl} alt={user.name} />
                            <AvatarFallback>{user.name?.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <div>
                            <div className="font-medium">{user.name}</div>
                            </div>
                        </div>
                        </TableCell>
                        <TableCell>
                            <Badge variant={projectCount > 0 ? "secondary" : "outline"}>{projectCount}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleImpersonate(user)}
                                    >
                                        <UserCog className="h-4 w-4 text-blue-600" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Ver como este usuario</p>
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>
                                        <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleDeleteUserClick(user, projectCount)}
                                        disabled={projectCount > 0 && !isReassignDialogOpen}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-600" />
                                        </Button>
                                    </span>
                                </TooltipTrigger>
                                {projectCount > 0 && (
                                    <TooltipContent>
                                        <p className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Reasigne los {projectCount} proyectos para poder eliminar.</p>
                                    </TooltipContent>
                                )}
                            </Tooltip>
                            {projectCount === 0 && (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <button id={`delete-trigger-${user.id}`} className="hidden" />
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                        <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Esta acción no se puede deshacer. Esto eliminará permanentemente al vendedor <span className="font-semibold">{user.name}</span> de la base de datos.
                                        </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction
                                            onClick={() => handleSimpleDeleteUser(user.id)}
                                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        >
                                            Sí, eliminar vendedor
                                        </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            )}
                        </TableCell>
                    </TableRow>
                    ))}
                </TableBody>
                </Table>
            ) : (
                <div className="text-center text-muted-foreground py-10 border-2 border-dashed rounded-lg">
                    <p className="mb-2">Aún no hay vendedores en su equipo.</p>
                    <Button onClick={() => setAddSalespersonDialogOpen(true)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Añadir su Primer Vendedor
                    </Button>
                </div>
            )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-3xl">Informe de Rendimiento de Ventas</CardTitle>
          <CardDescription>
            Métricas clave de rendimiento para cada vendedor este mes.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Total de Cotizaciones Enviadas</TableHead>
                  <TableHead>Tasa de Cierre (Ganadas/Total)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {salesReport.map(({ user, totalQuotes, closingRatio }) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.avatarUrl} alt={user.name} />
                          <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{user.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>{totalQuotes}</TableCell>
                    <TableCell>{closingRatio}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-3xl flex items-center gap-3"><Archive /> Pipeline Congelado</CardTitle>
          <CardDescription>
            Oportunidades a largo plazo para un futuro recontacto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {frozenPipelineProjects.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Fecha de Recontacto</TableHead>
                  <TableHead>Razón de la Pérdida</TableHead>
                  <TableHead>Notas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {frozenPipelineProjects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <div className="font-medium">{project.clientName}</div>
                      <div className="text-xs text-muted-foreground">{project.quoteTitle}</div>
                    </TableCell>
                    <TableCell>{project.assignedTo.name}</TableCell>
                    <TableCell>{project.futureRecontactDate ? format(parseISO(project.futureRecontactDate), 'd MMM, yyyy', { locale: es }) : 'N/A'}</TableCell>
                    <TableCell>{project.reasonForLoss}</TableCell>
                    <TableCell className="whitespace-normal max-w-xs">
                      {project.closingNotes}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center text-muted-foreground py-4">No hay proyectos en el pipeline congelado.</p>
          )}
        </CardContent>
      </Card>

       <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="font-headline text-2xl flex items-center gap-3 text-destructive"><Zap />Ajustes Avanzados</CardTitle>
          <CardDescription>
            Acciones que afectan permanentemente los datos de la aplicación. Proceda con precaución.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-destructive/10 rounded-lg">
            <div>
              <h3 className="font-semibold text-destructive-foreground">Reiniciar Datos de la Aplicación</h3>
              <p className="text-sm text-destructive-foreground/80">
                Esto eliminará permanentemente todos los proyectos y perfiles de vendedores (excepto el suyo).
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">Reiniciar Aplicación</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Está absolutamente seguro?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta acción es irreversible. Se eliminarán todos los proyectos y todos los perfiles de vendedores. Su cuenta de gerente no será eliminada. Para confirmar, escriba <span className="font-bold text-destructive">RESET</span> a continuación.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <Input
                  type="text"
                  placeholder="RESET"
                  value={resetConfirmationText}
                  onChange={(e) => setResetConfirmationText(e.target.value)}
                  className="mt-2"
                />
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleResetApp}
                    disabled={resetConfirmationText !== 'RESET' || isResetting}
                    className="bg-destructive hover:bg-destructive/90"
                  >
                    {isResetting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Entiendo, reiniciar la aplicación
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

    </div>
    <AddSalespersonDialog
        open={isAddSalespersonDialogOpen}
        onOpenChange={setAddSalespersonDialogOpen}
        onAddSalesperson={handleAddSalesperson}
    />
    {userToDelete && (
        <ReassignProjectsDialog
            open={isReassignDialogOpen}
            onOpenChange={setReassignDialogOpen}
            userToDelete={userToDelete}
            projectsToReassign={salesReport.find(r => r.user.id === userToDelete.id)?.projects || []}
            salesTeam={salesTeam.filter(u => u.id !== userToDelete.id)}
            onConfirm={handleReassignmentAndDelete}
        />
    )}
    </TooltipProvider>
  );
}



    