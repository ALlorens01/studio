
"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertTriangle,
  MoreHorizontal,
  PlusCircle,
  Search,
  AlertCircle,
  Users,
  FileUp,
  Gavel,
  MessageSquareWarning,
  Star,
} from 'lucide-react';
import {
  format,
  parseISO,
  differenceInDays,
  differenceInHours,
  formatDistanceToNow,
  isAfter,
} from 'date-fns';
import { es } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';

import { projects as initialProjects, users as initialUsers } from '@/lib/data';
import type { Project, Status, User, Priority } from '@/lib/types';
import { cn } from '@/lib/utils';
import { addNotification } from '@/lib/notifications';

import AddProjectDialog from './add-project-dialog';
import AiSuggestionModal from './ai-suggestion-modal';
import AssertiveInterventionModal from './assertive-intervention-modal';
import ManageEmployeesDialog from './manage-employees-dialog';
import ReviewQuoteModal from './review-quote-modal';
import ReassignProjectsDialog from './reassign-projects-dialog';
import SetPriorityModal from './set-priority-modal';

const statusTranslations: { [key in Status]: string } = {
  'REVISION_GERENCIAL': 'Revisión Gerencial',
  'Quote Pending': 'Cotización Pendiente',
  'Quote in Progress': 'Cotización en Progreso',
  'Quote Sent': 'Cotización Enviada',
  'Follow-up in Progress': 'Seguimiento en Progreso',
  'Approved': 'Aprobado',
  'Rejected': 'Rechazado',
  'On Hold': 'En Espera',
  'Closed': 'Cerrado',
};

const priorityTranslations: { [key in Priority]: string } = {
  High: 'Alta',
  Medium: 'Media',
  Low: 'Baja',
  Pending: 'Pendiente',
};

const statusStyles: { [key in Status]: string } = {
  'REVISION_GERENCIAL': 'bg-orange-200 text-orange-800',
  'Quote Pending': 'bg-gray-200 text-gray-800',
  'Quote in Progress': 'bg-blue-200 text-blue-800',
  'Quote Sent': 'bg-indigo-200 text-indigo-800',
  'Follow-up in Progress': 'bg-purple-200 text-purple-800',
  'Approved': 'bg-green-200 text-green-800',
  'Rejected': 'bg-red-200 text-red-800',
  'On Hold': 'bg-yellow-200 text-yellow-800',
  'Closed': 'bg-gray-500 text-white',
};

const priorityStyles: { [key in Priority]: string } = {
  High: 'border-red-500 text-red-500',
  Medium: 'border-yellow-500 text-yellow-500',
  Low: 'border-green-500 text-green-500',
  Pending: 'border-gray-400 text-gray-500 border-dashed',
};

const motivationalPhrases = [
  "¡La clave está en el seguimiento! Mantén el impulso.",
  "Un pequeño empujón ahora puede cerrar el trato. ¡Adelante!",
  "El interés del cliente tiene fecha de caducidad. ¡Es hora de actuar!",
  "No dejes que se enfríe. Un simple 'hola' puede hacer la diferencia.",
  "Cada día cuenta. ¿Cuál es tu próximo paso con este proyecto?",
];

type ProjectDashboardProps = {
  highlightedProjectId: string | null;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterAssignee: string;
  setFilterAssignee: (assignee: string) => void;
  filterPriority: Priority | 'all';
  setFilterPriority: (priority: Priority | 'all') => void;
};

export default function ProjectDashboard({
  highlightedProjectId,
  searchQuery,
  setSearchQuery,
  filterAssignee,
  setFilterAssignee,
  filterPriority,
  setFilterPriority,
}: ProjectDashboardProps) {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [isAiModalOpen, setAiModalOpen] = useState(false);
  const [isInterventionModalOpen, setInterventionModalOpen] = useState(false);
  const [isManageEmployeesOpen, setManageEmployeesOpen] = useState(false);
  const [isReviewQuoteModalOpen, setReviewQuoteModalOpen] = useState(false);
  const [isReassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [isSetPriorityModalOpen, setSetPriorityModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  const highlightedRowRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60000); 
    return () => clearInterval(timer);
  }, []);

  const { toast } = useToast();

  const filteredProjects = useMemo(() => {
    return projects
      .filter((project) =>
        (project.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.assignedTo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.priority.toLowerCase().includes(searchQuery.toLowerCase()))
      )
      .filter(
        (project) =>
          filterAssignee === 'all' || project.assignedTo.id === filterAssignee
      ).filter(
        (project) =>
          filterPriority === 'all' || project.priority === filterPriority
      );
  }, [projects, searchQuery, filterAssignee, filterPriority]);

  useEffect(() => {
    if (highlightedProjectId && filteredProjects.find(p => p.id === highlightedProjectId)) {
      setTimeout(() => {
        highlightedRowRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 100);
    }
  }, [highlightedProjectId, filteredProjects]);


  const overdueQuoteProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p =>
      (p.status === 'Quote Pending' || p.status === 'Quote in Progress') &&
      differenceInHours(now, parseISO(p.creationDate)) > 48 &&
      !p.managerFeedback
    );
  }, [projects, now]);

  const missedDeadlineProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p =>
      isAfter(now, parseISO(p.deadline)) &&
      !['Approved', 'Rejected', 'Closed'].includes(p.status)
    );
  }, [projects, now]);

  const handleUpdateProject = useCallback(
    (updatedProject: Project) => {
      setProjects((prevProjects) =>
        prevProjects.map((p) =>
          p.id === updatedProject.id ? updatedProject : p
        )
      );
    },
    []
  );

  const handleStatusChange = (project: Project, newStatus: Status) => {
    const isAdvancingToSentOrBeyond = [
      'Quote Sent',
      'Follow-up in Progress',
      'Approved',
      'Rejected',
      'On Hold',
      'Closed',
    ].includes(newStatus);
    
    if (project.status === 'REVISION_GERENCIAL') {
        toast({
            variant: "destructive",
            title: "Acción no permitida",
            description: "Este proyecto debe ser aprobado por un gerente a través de la vista de informes.",
        });
        return;
    }


    if (newStatus === 'Quote in Progress' && project.status === 'Quote Pending') {
      // Allow moving to 'In Progress' without any checks
    } else if (isAdvancingToSentOrBeyond) {
      if (!project.quoteUploaded) {
        toast({
          variant: 'destructive',
          title: 'Acción Restringida',
          description: 'Se debe cargar un documento de cotización antes de cambiar el estado a "Cotización Enviada" o posterior.',
        });
        return;
      }
      if (!project.quoteApproved) {
        toast({
          variant: 'destructive',
          title: 'Acción Restringida',
          description: 'La cotización debe ser aprobada por un gerente antes de poder ser enviada.',
        });
        return;
      }
    }

    handleUpdateProject({ ...project, status: newStatus, lastInteractionDate: new Date().toISOString() });
    toast({
      title: 'Estado Actualizado',
      description: `El estado de ${project.clientName} cambió a ${statusTranslations[newStatus]}.`,
    });
  };

  const handlePriorityChange = (projectId: string, newPriority: Priority) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    handleUpdateProject({ ...project, priority: newPriority, status: 'Quote Pending' });
    toast({
      title: 'Prioridad Actualizada',
      description: `La prioridad de ${project.clientName} cambió a ${priorityTranslations[newPriority]}. El estado se ha actualizado a 'Cotización Pendiente'.`,
    });
    setSetPriorityModalOpen(false);
  };

  const handleAddProject = (newProjectData: Omit<Project, 'id'>) => {
    const projectWithId = { ...newProjectData, id: `proj-${Date.now()}` };
    setProjects((prev) => [projectWithId, ...prev]);

    addNotification({
        id: `new-proj-${projectWithId.id}`,
        type: 'new_project',
        message: `Nuevo proyecto '${projectWithId.quoteTitle}' para ${projectWithId.clientName} está listo para su revisión.`,
        projectId: projectWithId.id,
        requestor: projectWithId.assignedTo, 
        date: new Date().toISOString(),
        read: false,
    });

    toast({
      title: 'Proyecto Enviado a Revisión',
      description: `${newProjectData.clientName} ha sido añadido y está pendiente de revisión gerencial.`,
    });
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
     toast({
      title: 'Proyecto Eliminado',
      description: `El proyecto ha sido eliminado exitosamente.`,
    });
  }

  const handleSimulateUpload = (project: Project) => {
    handleUpdateProject({ ...project, quoteUploaded: true, quoteFileName: 'quote.pdf', managerFeedback: undefined });
    toast({
      title: 'Cotización Cargada',
      description: `Se ha adjuntado una cotización de prueba a ${project.clientName}.`,
    });
  };

  const handleNeedsAttentionClick = (project: Project) => {
    setSelectedProject(project);
    setAiModalOpen(true);
  };

  const handleInterventionClick = (project: Project) => {
    setSelectedProject(project);
    setInterventionModalOpen(true);
  };

  const handleReviewQuoteClick = (project: Project) => {
    setSelectedProject(project);
    setReviewQuoteModalOpen(true);
  };
  
  const handleSetPriorityClick = (project: Project) => {
    // This action should be reserved for managers, typically from the reporting view
    // We'll simulate manager-only access here by allowing it on pending priority
    if (project.status === 'REVISION_GERENCIAL' || project.priority === 'Pending') {
      setSelectedProject(project);
      setSetPriorityModalOpen(true);
    } else {
        toast({
            variant: "destructive",
            title: "Acción no permitida",
            description: "La prioridad solo puede ser asignada por un gerente en la etapa de revisión.",
        });
    }
  };

  const handleApproveQuote = (projectId: string) => {
    setProjects(prev => prev.map(p => p.id === projectId ? {...p, quoteApproved: true, managerFeedback: undefined } : p));
    toast({
      title: 'Cotización Aprobada',
      description: 'La cotización ha sido aprobada y el estado ahora puede ser actualizado.'
    });
    setReviewQuoteModalOpen(false);
  }

  const handleSendBackQuote = (projectId: string, feedback: string) => {
    setProjects(prev => prev.map(p => p.id === projectId ? {
      ...p,
      quoteApproved: false,
      status: 'Quote in Progress',
      managerFeedback: feedback
    } : p));
    toast({
      title: 'Cotización Enviada para Revisión',
      description: 'Se ha notificado al vendedor sobre los cambios requeridos.'
    });
    setReviewQuoteModalOpen(false);
  };

  const handleAddUser = (name: string) => {
    const newUser: User = {
      id: `user-${Date.now()}`,
      name,
      avatarUrl: `https://i.pravatar.cc/40?u=user-${Date.now()}`,
    };
    setUsers(prev => [...prev, newUser]);
    toast({
      title: 'Empleado Añadido',
      description: `${name} ha sido añadido al equipo.`,
    });
  };

  const handleDeleteUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const assignedProjects = projects.filter(p => p.assignedTo.id === userId);

    if (assignedProjects.length > 0) {
      setUserToDelete(user);
      setReassignDialogOpen(true);
    } else {
      setUsers(prev => prev.filter(u => u.id !== userId));
      toast({
          title: 'Empleado Eliminado',
          description: `${user.name} ha sido eliminado del equipo.`,
      });
    }
  };

  const handleReassignAndclose = (fromUserId: string, toUserId: string) => {
    const toUser = users.find(u => u.id === toUserId);
    if (!toUser) return;

    setProjects(prev =>
      prev.map(p => p.assignedTo.id === fromUserId ? {...p, assignedTo: toUser} : p)
    );

    const fromUser = users.find(u => u.id === fromUserId);
    setUsers(prev => prev.filter(u => u.id !== fromUserId));

    setReassignDialogOpen(false);
    setUserToDelete(null);

    toast({
      title: 'Proyectos Reasignados y Empleado Eliminado',
      description: `Los proyectos de ${fromUser?.name} han sido reasignados a ${toUser.name}, y el empleado ha sido eliminado.`,
    });
  };

  const getFollowUpPrompt = (project: Project) => {
    if (!now) return null;
    if (['Approved', 'Rejected', 'Closed', 'REVISION_GERENCIAL'].includes(project.status)) return null;

    if (differenceInHours(now, parseISO(project.lastInteractionDate)) > 96) {
      const phraseIndex = project.id.length % motivationalPhrases.length;
      return motivationalPhrases[phraseIndex];
    }
    return null;
  };

  const getNeedsAttention = (project: Project) => {
    if (!now) return false;

    if (['Approved', 'Rejected', 'Closed', 'REVISION_GERENCIAL'].includes(project.status)) return false;

    if (project.status === 'Quote Sent' && differenceInDays(now, parseISO(project.lastInteractionDate)) > 2) {
      return true;
    }

    const daysToDeadline = differenceInDays(parseISO(project.deadline), now);
    if (daysToDeadline < 5 && daysToDeadline >= 0) {
      return true;
    }

    return false;
  };

  if (!now) {
    return null;
  }

  return (
    <>
      <div className="space-y-4">
        {overdueQuoteProjects.length > 0 && (
          <Card className="border-red-500 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-700 flex items-center gap-2">
                <AlertCircle className="h-6 w-6" />
                ACCIÓN URGENTE: Cotizaciones con más de 48 horas sin enviar
              </CardTitle>
              <CardDescription className="text-red-600">
                Los siguientes proyectos han excedido el límite de 48 horas para el envío de cotizaciones. Se requiere acción inmediata.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-red-700">
                {overdueQuoteProjects.map(p => <li key={p.id}>{p.clientName} (Asignado a: {p.assignedTo.name})</li>)}
              </ul>
            </CardContent>
          </Card>
        )}

        {missedDeadlineProjects.length > 0 && (
          <Card className="border-orange-500 bg-orange-50">
            <CardHeader>
              <CardTitle className="text-orange-700 flex items-center gap-2">
                <AlertTriangle className="h-6 w-6" />
                Alerta Persistente: Plazos de Cotización Incumplidos
              </CardTitle>
              <CardDescription className="text-orange-600">
                Las fechas límite para estos proyectos han pasado. Actualice su estado o tome las medidas necesarias de inmediato.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-orange-700">
                {missedDeadlineProjects.map(p => <li key={p.id}>{p.clientName} - Fecha límite: {format(parseISO(p.deadline), 'd MMM, yyyy', { locale: es })}</li>)}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <CardTitle className="font-headline text-3xl">Vista de Colaboración</CardTitle>
              <CardDescription>
                Un resumen de todos los proyectos de ventas en curso.
              </CardDescription>
            </div>
            <div className="flex flex-col md:flex-row items-start md:items-center gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Filtrar por cliente, persona, prioridad..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Select value={filterAssignee} onValueChange={setFilterAssignee}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filtrar por persona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los vendedores</SelectItem>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterPriority} onValueChange={(value) => setFilterPriority(value as Priority | 'all')}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filtrar por prioridad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las prioridades</SelectItem>
                  <SelectItem value="High">Alta</SelectItem>
                  <SelectItem value="Medium">Media</SelectItem>
                  <SelectItem value="Low">Baja</SelectItem>
                  <SelectItem value="Pending">Pendiente</SelectItem>
                </SelectContent>
              </Select>
               <Button onClick={() => setManageEmployeesOpen(true)} variant="outline">
                <Users className="mr-2 h-4 w-4" />
                Gestionar Empleados
              </Button>
               <Button onClick={() => setAddDialogOpen(true)} className="w-full md:w-auto">
                <PlusCircle className="mr-2 h-4 w-4" />
                Añadir Proyecto
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente / Título de Cotización</TableHead>
                <TableHead>Asignado a</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Prioridad</TableHead>
                <TableHead>Fecha Límite</TableHead>
                <TableHead>Última Interacción</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProjects.map((project) => {
                const isOverdue = (project.status === 'Quote Pending' || project.status === 'Quote in Progress') && differenceInHours(now, parseISO(project.creationDate)) > 48 && !project.managerFeedback;
                const followUpPrompt = getFollowUpPrompt(project);

                const isStatusChangeDisabled = (newStatus: Status) => {
                  if (project.status === 'REVISION_GERENCIAL') return true;
                  if (newStatus === 'Quote in Progress' && project.status === 'Quote Pending') return false;
                  
                  const isAdvancingToSentOrBeyond = ['Quote Sent', 'Follow-up in Progress', 'Approved', 'Rejected', 'On Hold', 'Closed'].includes(newStatus);
                  if (isAdvancingToSentOrBeyond && (!project.quoteUploaded || !project.quoteApproved)) return true;

                  return false;
                };

                const getTooltipContent = () => {
                  if (project.quoteUploaded && !project.quoteApproved) {
                    return 'Esperando aprobación del gerente.';
                  }
                  if (!project.quoteUploaded) {
                    return 'Cargue la cotización para continuar.';
                  }
                   if (project.status === 'REVISION_GERENCIAL') {
                    return 'Manager action required in Reporting View.';
                  }
                  return '';
                }

                const isHighlighted = project.id === highlightedProjectId;

                return (
                  <TableRow
                    key={project.id}
                    ref={isHighlighted ? highlightedRowRef : null}
                    className={cn(
                      isOverdue ? 'bg-red-50' : '',
                      project.managerFeedback ? 'bg-yellow-50' : '',
                      isHighlighted ? 'bg-blue-100/70 animate-pulse-once' : '',
                      project.status === 'REVISION_GERENCIAL' ? 'bg-orange-50' : ''
                    )}
                  >
                    <TableCell className="font-medium">
                      <div>{project.clientName}</div>
                      <div className="text-xs text-muted-foreground">{project.quoteTitle}</div>
                      {followUpPrompt && (
                        <div className="text-xs text-blue-600 mt-1 italic">{followUpPrompt}</div>
                      )}
                      {project.managerFeedback && (
                         <div className="text-xs text-yellow-700 mt-2 p-2 bg-yellow-100 rounded-md border border-yellow-200">
                           <p className="font-semibold flex items-center gap-1"><MessageSquareWarning className="h-4 w-4" /> Comentarios del Gerente:</p>
                           <p className="italic">"{project.managerFeedback}"</p>
                         </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={project.assignedTo.avatarUrl} alt={project.assignedTo.name} />
                          <AvatarFallback>{project.assignedTo.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span>{project.assignedTo.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={project.status}
                        onValueChange={(value: Status) => handleStatusChange(project, value)}
                        disabled={project.status === 'REVISION_GERENCIAL'}
                      >
                          <SelectTrigger className="w-48 focus:ring-0 focus:ring-offset-0 border-0 shadow-none bg-transparent disabled:opacity-50 disabled:cursor-not-allowed">
                              <SelectValue>
                                  <Badge className={`${statusStyles[project.status]} hover:${statusStyles[project.status]}`}>{statusTranslations[project.status]}</Badge>
                              </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                              {Object.keys(statusStyles).map(status => (
                                  <SelectItem
                                    key={status}
                                    value={status}
                                    disabled={isStatusChangeDisabled(status as Status)}
                                  >
                                      <Badge className={`${statusStyles[status as Status]} hover:${statusStyles[status as Status]}`}>{statusTranslations[status as Status]}</Badge>
                                  </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                      {getTooltipContent() && (
                          <div className="text-xs text-muted-foreground mt-1 max-w-[150px]">
                            {getTooltipContent()}
                          </div>
                        )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>${project.estimatedValue.toLocaleString()}</span>
                      </div>
                    </TableCell>
                     <TableCell>
                      <button onClick={() => handleSetPriorityClick(project)} className="w-full text-left" disabled={project.status !== 'REVISION_GERENCIAL' && project.priority !== 'Pending'}>
                        <Badge variant="outline" className={cn(priorityStyles[project.priority], "cursor-pointer hover:bg-muted/50 w-full justify-center disabled:cursor-not-allowed disabled:opacity-60")}>
                           {project.status === 'REVISION_GERENCIAL' ? <Star className="h-3 w-3 mr-1"/> : null} {priorityTranslations[project.priority]}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell>{format(parseISO(project.deadline), 'd MMM, yyyy', { locale: es })}</TableCell>
                     <TableCell>
                      {formatDistanceToNow(parseISO(project.lastInteractionDate), { addSuffix: true, locale: es })}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {project.quoteUploaded && !project.quoteApproved && project.status !== 'REVISION_GERENCIAL' && (
                           <Button variant="ghost" size="icon" onClick={() => handleReviewQuoteClick(project)} title="Revisar Cotización">
                             <Gavel className={cn("h-5 w-5", project.managerFeedback ? "text-yellow-600" : "text-blue-600")} />
                             <span className="sr-only">Revisar Cotización</span>
                           </Button>
                        )}
                        {isOverdue && (
                          <Button variant="ghost" size="icon" onClick={() => handleInterventionClick(project)} title="CRÍTICO: Cotización Atrasada">
                            <AlertCircle className="h-5 w-5 text-red-600 animate-pulse" />
                            <span className="sr-only">CRÍTICO: Cotización Atrasada</span>
                          </Button>
                        )}
                        {getNeedsAttention(project) && !isOverdue && (
                          <Button variant="ghost" size="icon" onClick={() => handleNeedsAttentionClick(project)} title="Necesita Atención">
                            <AlertTriangle className="h-5 w-5 text-yellow-600" />
                            <span className="sr-only">Necesita Atención</span>
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menú</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleSimulateUpload(project)} disabled={project.quoteUploaded && !project.managerFeedback || project.status === 'REVISION_GERENCIAL'}>
                              <FileUp className="mr-2 h-4 w-4" />
                              Cargar Cotización
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteProject(project.id)}>
                              Eliminar Proyecto
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <AddProjectDialog open={isAddDialogOpen} onOpenChange={setAddDialogOpen} onAddProject={handleAddProject} users={users} />
      <ManageEmployeesDialog
        open={isManageEmployeesOpen}
        onOpenChange={setManageEmployeesOpen}
        users={users}
        onAddUser={handleAddUser}
        onDeleteUser={handleDeleteUser}
      />
      {userToDelete && (
        <ReassignProjectsDialog
          open={isReassignDialogOpen}
          onOpenChange={setReassignDialogOpen}
          userToDelete={userToDelete}
          users={users.filter(u => u.id !== userToDelete.id)}
          projectsToReassign={projects.filter(p => p.assignedTo.id === userToDelete.id)}
          onReassignAndClose={handleReassignAndclose}
        />
      )}
      {selectedProject && <AiSuggestionModal open={isAiModalOpen} onOpenChange={setAiModalOpen} project={selectedProject} />}
      {selectedProject && <AssertiveInterventionModal open={isInterventionModalOpen} onOpenChange={setInterventionModalOpen} project={selectedProject} />}
      {selectedProject && <ReviewQuoteModal open={isReviewQuoteModalOpen} onOpenChange={setReviewQuoteModalOpen} project={selectedProject} onApproveQuote={handleApproveQuote} onSendBackQuote={handleSendBackQuote} />}
      {selectedProject && <SetPriorityModal open={isSetPriorityModalOpen} onOpenChange={setSetPriorityModalOpen} project={selectedProject} onSetPriority={handlePriorityChange} />}
    </>
  );
}

    
    