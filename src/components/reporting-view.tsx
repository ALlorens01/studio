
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
import { Bell, FilePlus, Eye, AlertOctagon, Archive, Loader2, Trash2, Users2, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs, onSnapshot, Query, where } from 'firebase/firestore';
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
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';


type ReportingViewProps = {
  onNavigateToProject: (projectId: string) => void;
  currentUserProfile: UserProfile;
};


export default function ReportingView({ onNavigateToProject, currentUserProfile }: ReportingViewProps) {
  const firestore = useFirestore();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [areProjectsLoading, setAreProjectsLoading] = useState(true);
  const [salesTeam, setSalesTeam] = useState<UserProfile[]>([]);
  const [areUsersLoading, setAreUsersLoading] = useState(false);
  
  const { toast } = useToast();

  useEffect(() => {
    const sub = notificationsStore.subscribe(setNotifications);
    return () => sub.unsubscribe();
  }, []);

  const isManager = currentUserProfile.role === 'manager';

  useEffect(() => {
    if (!firestore || !isManager) {
        setAreProjectsLoading(false);
        return;
    };

    setAreProjectsLoading(true);
    const projectsQuery = collection(firestore, 'projects');
    const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
        const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        setProjects(projectsData);
        setAreProjectsLoading(false);
    }, (error) => {
        console.error("Error fetching projects:", error);
        const permissionError = new FirestorePermissionError({ path: 'projects', operation: 'list' });
        errorEmitter.emit('permission-error', permissionError);
        setAreProjectsLoading(false);
    });

    return () => unsubscribeProjects();
  }, [firestore, isManager]);


  useEffect(() => {
    if (isManager && firestore) {
      setAreUsersLoading(true);
      const usersQuery = query(collection(firestore, 'users'), where('role', '==', 'sales'));
      const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
        const usersData = snapshot.docs.map(doc => doc.data() as UserProfile);
        setSalesTeam(usersData);
        setAreUsersLoading(false);
      }, (error) => {
         console.error("Error fetching users:", error);
         const permissionError = new FirestorePermissionError({ path: 'users', operation: 'list' });
         errorEmitter.emit('permission-error', permissionError);
         setAreUsersLoading(false);
      });
      return () => unsubscribeUsers();
    }
  }, [isManager, firestore]);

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
    return salesTeam.map(user => {
        const userProjects = projects.filter(p => p.assignedTo.id === user.uid);
        
        const quotesThisMonth = userProjects.filter(p => p.quoteSentDate && isThisMonth(parseISO(p.quoteSentDate))).length;

        const closedProjects = userProjects.filter(p => p.status === 'Approved' || p.status === 'Closed (Lost)');
        const wonProjects = closedProjects.filter(p => p.status === 'Approved').length;

        const closingRatio = closedProjects.length > 0 ? (wonProjects / closedProjects.length) * 100 : 0;

        return {
          user,
          totalQuotes: quotesThisMonth,
          closingRatio: parseFloat(closingRatio.toFixed(2)),
          projectCount: userProjects.length,
        };
    }).sort((a, b) => a.user.displayName.localeCompare(b.user.displayName));
  }, [projects, salesTeam]);


  const handleMarkAsRead = (id: string) => {
    markNotificationAsRead(id);
  }
  
  const handleViewProject = (notification: AppNotification) => {
    handleMarkAsRead(notification.id);
    onNavigateToProject(notification.projectId);
  };

  const handleDeleteUser = (userId: string) => {
      if (!firestore) return;
      const userRef = doc(firestore, 'users', userId);
      deleteDocumentNonBlocking(userRef);
      toast({
        title: 'Vendedor Eliminado',
        description: 'El usuario ha sido eliminado del sistema.',
      });
  };

  if (areProjectsLoading || areUsersLoading) {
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
        <CardHeader>
          <CardTitle className="font-headline text-3xl flex items-center gap-3"><Users2 /> Gestión de Vendedores</CardTitle>
          <CardDescription>
            Supervisar y gestionar el equipo de ventas. Los vendedores solo pueden ser eliminados si no tienen proyectos asignados.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                  <TableRow key={user.uid}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={user.photoURL} alt={user.displayName} />
                          <AvatarFallback>{user.displayName?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{user.displayName}</div>
                          <div className="text-sm text-muted-foreground">{user.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                        <Badge variant={projectCount > 0 ? "secondary" : "outline"}>{projectCount}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                       <Tooltip>
                        <TooltipTrigger asChild>
                          {/* Span is needed for Tooltip to work on a disabled button */}
                          <span> 
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={projectCount > 0}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción no se puede deshacer. Esto eliminará permanentemente al vendedor <span className="font-semibold">{user.displayName}</span> de la base de datos.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDeleteUser(user.uid)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Sí, eliminar vendedor
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </span>
                        </TooltipTrigger>
                        {projectCount > 0 && (
                          <TooltipContent>
                            <p className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Reasigne los {projectCount} proyectos para poder eliminar.</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
                  <TableRow key={user.uid}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.photoURL} alt={user.displayName} />
                          <AvatarFallback>{user.displayName.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{user.displayName}</span>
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
    </div>
    </TooltipProvider>
  );
}

    