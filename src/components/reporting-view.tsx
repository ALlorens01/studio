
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
import { Bell, FilePlus, Eye, AlertOctagon, Archive, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';


type ReportingViewProps = {
  onNavigateToProject: (projectId: string) => void;
  currentUserProfile: UserProfile;
};


export default function ReportingView({ onNavigateToProject, currentUserProfile }: ReportingViewProps) {
  const firestore = useFirestore();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [salesTeam, setSalesTeam] = useState<User[]>([]);
  const [areUsersLoading, setAreUsersLoading] = useState(false);
  
  useEffect(() => {
    const sub = notificationsStore.subscribe(setNotifications);
    return () => sub.unsubscribe();
  }, []);

  const isManager = currentUserProfile.role === 'manager';

  const projectsQuery = useMemo(() => {
    if (firestore && isManager) {
      return collection(firestore, 'projects');
    }
    return null;
  }, [firestore, isManager]);

  const { data: projects, isLoading: areProjectsLoading, error } = useCollection<Project>(projectsQuery);

  useEffect(() => {
    if (isManager && firestore) {
      const fetchUsers = async () => {
        setAreUsersLoading(true);
        try {
          const usersQuery = collection(firestore, 'users');
          const querySnapshot = await getDocs(usersQuery);
          const usersData = querySnapshot.docs.map(doc => doc.data() as UserProfile);
          const sales = usersData
            .filter(u => u.role === 'sales')
            .map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
          setSalesTeam(sales);
        } catch (error) {
          console.error("Error fetching users:", error);
          const permissionError = new FirestorePermissionError({
            path: 'users',
            operation: 'list',
          });
          errorEmitter.emit('permission-error', permissionError);
        } finally {
          setAreUsersLoading(false);
        }
      };
      fetchUsers();
    }
  }, [isManager, firestore]);

  const projectsForReview = useMemo(() => {
      if (!projects) return [];
      return projects
        .filter(p => p.status === 'REVISION_GERENCIAL')
        .sort((a, b) => parseISO(b.creationDate).getTime() - parseISO(a.creationDate).getTime());
  }, [projects]);
  
  const frozenPipelineProjects = useMemo(() => {
    if (!projects) return [];
    return projects
      .filter(p => p.status === 'Closed (Lost)' && p.futureRecontactDate)
      .sort((a, b) => parseISO(a.futureRecontactDate!).getTime() - parseISO(b.futureRecontactDate!).getTime());
  }, [projects]);

  const unreadSyncRequests = notifications.filter(n => !n.read && n.type === 'sync_request');
  const unreadNewProjects = notifications.filter(n => !n.read && n.type === 'new_project');
  
  const salesReport = useMemo((): { user: User; totalQuotes: number; closingRatio: number; }[] => {
    if (!projects || salesTeam.length === 0) return [];
    return salesTeam.map(user => {
        const userProjects = projects.filter(p => p.assignedTo.id === user.id);
        
        const quotesThisMonth = userProjects.filter(p => p.quoteSentDate && isThisMonth(parseISO(p.quoteSentDate))).length;

        const closedProjects = userProjects.filter(p => p.status === 'Approved' || p.status === 'Closed (Lost)');
        const wonProjects = closedProjects.filter(p => p.status === 'Approved').length;

        const closingRatio = closedProjects.length > 0 ? (wonProjects / closedProjects.length) * 100 : 0;

        return {
          user,
          totalQuotes: quotesThisMonth,
          closingRatio: parseFloat(closingRatio.toFixed(2)),
        };
    });
  }, [projects, salesTeam]);


  const handleMarkAsRead = (id: string) => {
    markNotificationAsRead(id);
  }
  
  const handleViewProject = (notification: AppNotification) => {
    handleMarkAsRead(notification.id);
    onNavigateToProject(notification.projectId);
  };

  if (areProjectsLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  if (error) {
    throw error;
  }
  
  if (!isManager) {
    return null; // Should not happen if routing is correct, but as a safeguard.
  }

  return (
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
          <CardTitle className="font-headline text-3xl">Informe de Rendimiento de Ventas</CardTitle>
          <CardDescription>
            Métricas clave de rendimiento para cada vendedor.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {areUsersLoading ? (
            <div className="flex justify-center items-center h-24">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Total de Cotizaciones Enviadas (Este Mes)</TableHead>
                  <TableHead>Tasa de Cierre (Ganadas/Total Cerradas)</TableHead>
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
          )}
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
                    <TableCell className="whitespace-normal">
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
  );
}

    