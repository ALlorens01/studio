
"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';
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
  Trash2,
  Loader2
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
import type { Project, Status, User, Priority, LossReason, FutureAction, UserProfile } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where, doc, addDoc, Query, DocumentData, deleteDoc, getDocs, deleteField, onSnapshot } from 'firebase/firestore';


import AddProjectDialog from './add-project-dialog';
import AiSuggestionModal from './ai-suggestion-modal';
import StagnationAuditModal from './stagnation-audit-modal';
import ReviewQuoteModal from './review-quote-modal';
import SetPriorityModal from './set-priority-modal';
import LossAuditModal from './loss-audit-modal';
import { setDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { addNotification } from '@/lib/notifications';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

const statusTranslations: { [key in Status]: string } = {
  'REVISION_GERENCIAL': 'Revisión Gerencial',
  'PENDING_CLIENT_INPUT': 'Pendiente de Cliente',
  'INTERNAL_ELABORATION': 'Elaboración Interna',
  'Quote Sent': 'Cotización Enviada',
  'Follow-up in Progress': 'Seguimiento en Progreso',
  'Approved': 'Aprobado',
  'Closed (Lost)': 'Cerrado (Perdido)',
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
  'PENDING_CLIENT_INPUT': 'bg-gray-200 text-gray-800',
  'INTERNAL_ELABORATION': 'bg-blue-200 text-blue-800',
  'Quote Sent': 'bg-indigo-200 text-indigo-800',
  'Follow-up in Progress': 'bg-purple-200 text-purple-800',
  'Approved': 'bg-green-200 text-green-800',
  'Closed (Lost)': 'bg-red-200 text-red-800',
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
  currentUserProfile: UserProfile;
};

export default function ProjectDashboard({
  currentUserProfile,
}: ProjectDashboardProps) {
  const firestore = useFirestore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [areProjectsLoading, setAreProjectsLoading] = useState(true);
  
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [isAiModalOpen, setAiModalOpen] = useState(false);
  const [isStagnationModalOpen, setStagnationModalOpen] = useState(false);
  const [isReviewQuoteModalOpen, setReviewQuoteModalOpen] = useState(false);
  const [isSetPriorityModalOpen, setSetPriorityModalOpen] = useState(false);
  const [isLossAuditModalOpen, setLossAuditModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  const [salesTeam, setSalesTeam] = useState<User[]>([]);
  const [areUsersLoading, setAreUsersLoading] = useState(false);

  const highlightedRowRef = useRef<HTMLTableRowElement>(null);
  const isManager = currentUserProfile.role === 'manager';

  const { toast } = useToast();

  useEffect(() => {
    if (!firestore) return;

    let q: Query;
    const projectsCollection = collection(firestore, 'projects');

    if (isManager) {
      q = query(projectsCollection);
    } else {
      q = query(projectsCollection, where('assignedTo.id', '==', currentUserProfile.uid));
    }
    
    setAreProjectsLoading(true);

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        setProjects(projectsData);
        setAreProjectsLoading(false);
      },
      (err) => {
        console.error("Error fetching projects: ", err);
        const permissionError = new FirestorePermissionError({
            path: 'projects',
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setAreProjectsLoading(false);
      }
    );
    
    return () => unsubscribe();

  }, [firestore, isManager, currentUserProfile.uid]);
  
  useEffect(() => {
    if (isManager && firestore) {
      const fetchUsers = async () => {
        setAreUsersLoading(true);
        try {
          const usersCollection = collection(firestore, 'users');
          const querySnapshot = await getDocs(usersCollection);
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
  
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60000); 
    return () => clearInterval(timer);
  }, []);

  const onUpdateProject = useCallback((projectId: string, updateData: Partial<Omit<Project, 'id'>>) => {
      if (!firestore) return;
      const projectRef = doc(firestore, 'projects', projectId);
      const dataWithTimestamp = { ...updateData, lastInteractionDate: new Date().toISOString() };
      
      const updatePayload: any = { ...dataWithTimestamp };
      if (updateData.stagnationAuditLog === null) {
          updatePayload.stagnationAuditLog = deleteField();
      }

      updateDocumentNonBlocking(projectRef, updatePayload);
      // Optimistic update handled by onSnapshot listener

  }, [firestore]);


  const onAddProject = useCallback(async (newProjectData: Omit<Project, 'id'>) => {
    if (!firestore) return;
    const projectsCollection = collection(firestore, 'projects');
    
    try {
        const docRef = await addDoc(projectsCollection, newProjectData);
        // The optimistic update will be handled by the onSnapshot listener
        
        addNotification({
            id: `new-proj-${docRef.id}`,
            type: 'new_project',
            message: `Nuevo proyecto '${newProjectData.quoteTitle}' para ${newProjectData.clientName} está listo para su revisión.`,
            projectId: docRef.id,
            requestor: {
                id: currentUserProfile.uid,
                name: currentUserProfile.displayName,
                avatarUrl: currentUserProfile.photoURL,
            },
            date: new Date().toISOString(),
            read: false,
        });

        toast({
            title: 'Proyecto Enviado a Revisión',
            description: `${newProjectData.clientName} ha sido añadido y está pendiente de revisión gerencial.`,
        });
    } catch(e) {
        console.error("Error adding project: ", e);
        toast({
            variant: "destructive",
            title: "Error al añadir proyecto",
            description: "No se pudo crear el nuevo proyecto. Por favor, inténtelo de nuevo.",
        });
    }
  }, [firestore, currentUserProfile, toast]);


  const filteredProjects = useMemo(() => {
    let projectsToFilter = projects;
    
    return projectsToFilter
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


  const stagnantProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p =>
      (p.status === 'PENDING_CLIENT_INPUT' || p.status === 'INTERNAL_ELABORATION') &&
      differenceInHours(now, parseISO(p.lastInteractionDate)) > 48 &&
      !p.stagnationAuditLog
    );
  }, [projects, now]);

  const missedDeadlineProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p =>
      p.deadline && isAfter(now, parseISO(p.deadline)) &&
      !['Approved', 'Closed (Lost)', 'Closed'].includes(p.status)
    );
  }, [projects, now]);


  const handleStatusChange = (project: Project, newStatus: Status) => {
    if (newStatus === 'Closed (Lost)') {
      setSelectedProject(project);
      setLossAuditModalOpen(true);
      return;
    }

    const isAdvancingToSentOrBeyond = [
      'Quote Sent',
      'Follow-up in Progress',
      'Approved',
      'On Hold',
      'Closed',
    ].includes(newStatus);
    
    if (project.status === 'REVISION_GERENCIAL' && !isManager) {
        toast({
            variant: "destructive",
            title: "Acción no permitida",
            description: "Este proyecto debe ser aprobado por un gerente.",
        });
        return;
    }

    if (newStatus === 'INTERNAL_ELABORATION' && project.status === 'PENDING_CLIENT_INPUT') {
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
    const updateData: Partial<Project> = { status: newStatus };
    if (project.stagnationAuditLog) {
        updateData.stagnationAuditLog = undefined;
    }

    onUpdateProject(project.id, updateData);
    toast({
      title: 'Estado Actualizado',
      description: `El estado de ${project.clientName} cambió a ${statusTranslations[newStatus]}.`,
    });
  };

  const handlePriorityChange = (projectId: string, newPriority: Priority) => {
    onUpdateProject(projectId, { priority: newPriority, status: 'INTERNAL_ELABORATION' });
    const project = projects.find(p => p.id === projectId);
    if(project) {
        toast({
          title: 'Prioridad Actualizada',
          description: `La prioridad de ${project.clientName} cambió a ${priorityTranslations[newPriority]}. El estado se ha actualizado a 'Elaboración Interna'.`,
        });
    }
    setSetPriorityModalOpen(false);
  };

  const handleDeleteProject = (projectId: string) => {
    if (!firestore) return;
    const projectRef = doc(firestore, 'projects', projectId);
    deleteDocumentNonBlocking(projectRef);
    // Optimistic update handled by onSnapshot listener
    toast({
      title: 'Proyecto Eliminado',
      description: `El proyecto ha sido eliminado.`,
    });
  };

  const handleSimulateUpload = (project: Project) => {
    onUpdateProject(project.id, { quoteUploaded: true, quoteFileName: 'quote.pdf', managerFeedback: undefined });
    toast({
      title: 'Cotización Cargada',
      description: `Se ha adjuntado una cotización de prueba a ${project.clientName}.`,
    });
  };

  const handleNeedsAttentionClick = (project: Project) => {
    setSelectedProject(project);
    setAiModalOpen(true);
  };

  const handleStagnationClick = (project: Project) => {
    setSelectedProject(project);
    setStagnationModalOpen(true);
  };

  const handleReviewQuoteClick = (project: Project) => {
    setSelectedProject(project);
    setReviewQuoteModalOpen(true);
  };
  
  const handleSetPriorityClick = (project: Project) => {
    if (isManager && project.status === 'REVISION_GERENCIAL') {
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
    if (!isManager) return;
    onUpdateProject(projectId, { quoteApproved: true, managerFeedback: undefined });
    toast({
      title: 'Cotización Aprobada',
      description: 'La cotización ha sido aprobada y el estado ahora puede ser actualizado.'
    });
    setReviewQuoteModalOpen(false);
  }

  const handleSendBackQuote = (projectId: string, feedback: string) => {
    if (!isManager) return;
    onUpdateProject(projectId, {
      quoteApproved: false,
      status: 'INTERNAL_ELABORATION',
      managerFeedback: feedback
    });
    toast({
      title: 'Cotización Enviada para Revisión',
      description: 'Se ha notificado al vendedor sobre los cambios requeridos.'
    });
    setReviewQuoteModalOpen(false);
  };

  const getFollowUpPrompt = (project: Project) => {
    if (!now || !project.lastInteractionDate) return null;
    if (['Approved', 'Closed (Lost)', 'Closed', 'REVISION_GERENCIAL'].includes(project.status)) return null;

    if (differenceInHours(now, parseISO(project.lastInteractionDate)) > 96) {
      const phraseIndex = project.id.length % motivationalPhrases.length;
      return motivationalPhrases[phraseIndex];
    }
    return null;
  };

  const getNeedsAttention = (project: Project) => {
    if (!now || !project.lastInteractionDate || !project.deadline) return false;

    if (['Approved', 'Closed (Lost)', 'Closed', 'REVISION_GERENCIAL'].includes(project.status)) return false;

    if (project.status === 'Quote Sent' && differenceInDays(now, parseISO(project.lastInteractionDate)) > 2) {
      return true;
    }

    const daysToDeadline = differenceInDays(parseISO(project.deadline), now);
    if (daysToDeadline < 5 && daysToDeadline >= 0) {
      return true;
    }

    return false;
  };

  const handleSaveAuditLog = (projectId: string, log: string) => {
      onUpdateProject(projectId, {
          stagnationAuditLog: log,
      });
      setStagnationModalOpen(false);
      toast({
          title: "Registro de Auditoría Guardado",
          description: "La explicación ha sido guardada y el proyecto ha sido actualizado.",
      });
  };

  const handleSaveLossAudit = (
    projectId: string,
    reason: LossReason,
    action: FutureAction,
    notes: string,
    recontactDate?: string
  ) => {

    onUpdateProject(projectId, {
      status: 'Closed (Lost)',
      reasonForLoss: reason,
      futureAction: action,
      closingNotes: notes,
      futureRecontactDate: recontactDate,
    });
    
    const project = projects.find(p => p.id === projectId);
    if(project) {
        toast({
          title: 'Auditoría de Pérdida Guardada',
          description: `El proyecto para ${project.clientName} ha sido marcado como 'Cerrado (Perdido)'.`,
        });
    }
    setLossAuditModalOpen(false);
  };
  
  const getClientLogoUrl = (clientName: string) => {
    const domain = clientName.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
    return `https://logo.clearbit.com/${domain}`;
  };


  if (!now || areProjectsLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  return (
    <>
      <div className="space-y-4">
        {stagnantProjects.length > 0 && (
          <Card className="border-red-500 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-700 flex items-center gap-2">
                <AlertCircle className="h-6 w-6" />
                ACCIÓN URGENTE: Proyectos estancados por más de 48 horas
              </CardTitle>
              <CardDescription className="text-red-600">
                Los siguientes proyectos no han tenido cambios de estado en más de 48 horas. Se requiere una auditoría obligatoria.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-red-700">
                {stagnantProjects.map(p => <li key={p.id}>{p.clientName} (Asignado a: {p.assignedTo.name})</li>)}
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
              {isManager && (
                <Select value={filterAssignee} onValueChange={setFilterAssignee}>
                  <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Filtrar por persona" />
                  </SelectTrigger>
                  <SelectContent>
                     {areUsersLoading ? (
                        <div className="flex items-center justify-center p-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      ) : (
                        <>
                          <SelectItem value="all">Todos los vendedores</SelectItem>
                          {salesTeam.map((user) => (
                            <SelectItem key={user.id} value={user.id}>
                              {user.name}
                            </SelectItem>
                          ))}
                        </>
                      )}
                  </SelectContent>
                </Select>
              )}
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
              {isManager && (
                <Button onClick={() => setAddDialogOpen(true)} className="w-full md:w-auto">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Añadir Proyecto
                </Button>
              )}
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
                const isInteractionAllowed = isManager || project.assignedTo.id === currentUserProfile.uid;
                const isStagnant = stagnantProjects.some(p => p.id === project.id);
                const followUpPrompt = getFollowUpPrompt(project);

                const isStatusChangeDisabled = (newStatus: Status) => {
                  if (project.status === 'REVISION_GERENCIAL' && !isManager) return true;
                  
                  const isAdvancingToSentOrBeyond = ['Quote Sent', 'Follow-up in Progress', 'Approved', 'On Hold', 'Closed'].includes(newStatus);
                  if (isAdvancingToSentOrBeyond && (!project.quoteUploaded || !project.quoteApproved)) return true;

                  return false;
                };
                
                const getTooltipContent = () => {
                  if (!isInteractionAllowed) return 'No tienes permiso para editar este proyecto.';
                  if (project.status === 'REVISION_GERENCIAL' && !isManager) {
                    return 'Acción del gerente requerida.';
                  }
                  if (project.quoteUploaded && !project.quoteApproved) {
                    return 'Esperando aprobación del gerente.';
                  }
                  if (!project.quoteUploaded) {
                    return 'Cargue la cotización para continuar.';
                  }
                  return '';
                }

                const isHighlighted = project.id === highlightedProjectId;

                return (
                  <TableRow
                    key={project.id}
                    ref={isHighlighted ? highlightedRowRef : null}
                    className={cn(
                      isStagnant ? 'bg-red-50' : '',
                      project.managerFeedback ? 'bg-yellow-50' : '',
                      isHighlighted ? 'bg-blue-100/70 animate-pulse-once' : '',
                      project.status === 'REVISION_GERENCIAL' ? 'bg-orange-50' : '',
                      !isInteractionAllowed ? 'opacity-70' : ''
                    )}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Image
                          src={getClientLogoUrl(project.clientName)}
                          alt={`${project.clientName} logo`}
                          width={24}
                          height={24}
                          className="h-6 w-6 object-contain rounded-sm"
                          unoptimized // Using a third-party optimizer
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(project.clientName)}&background=random&size=32`;
                            target.onerror = null;
                          }}
                        />
                        <span>{project.clientName}</span>
                      </div>
                      <div className="text-xs text-muted-foreground pl-8 mt-1">{project.quoteTitle}</div>
                      {followUpPrompt && (
                        <div className="text-xs text-blue-600 mt-1 italic pl-8">{followUpPrompt}</div>
                      )}
                      {project.managerFeedback && (
                         <div className="text-xs text-yellow-700 mt-2 p-2 bg-yellow-100 rounded-md border border-yellow-200 ml-8">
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
                        disabled={!isInteractionAllowed || (project.status === 'REVISION_GERENCIAL' && !isManager)}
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
                                    disabled={!isInteractionAllowed || isStatusChangeDisabled(status as Status)}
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
                      <button onClick={() => handleSetPriorityClick(project)} className="w-full text-left" disabled={!isInteractionAllowed || !isManager || project.status !== 'REVISION_GERENCIAL'}>
                        <Badge variant="outline" className={cn(priorityStyles[project.priority], "cursor-pointer hover:bg-muted/50 w-full justify-center disabled:cursor-not-allowed disabled:opacity-60")}>
                           {project.status === 'REVISION_GERENCIAL' ? <Star className="h-3 w-3 mr-1"/> : null} {priorityTranslations[project.priority]}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell>{project.deadline ? format(parseISO(project.deadline), 'd MMM, yyyy', { locale: es }) : 'N/A'}</TableCell>
                     <TableCell>
                      {project.lastInteractionDate ? formatDistanceToNow(parseISO(project.lastInteractionDate), { addSuffix: true, locale: es }) : 'N/A'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isManager && project.quoteUploaded && !project.quoteApproved && project.status !== 'REVISION_GERENCIAL' && (
                           <Button variant="ghost" size="icon" onClick={() => handleReviewQuoteClick(project)} title="Revisar Cotización" disabled={!isInteractionAllowed}>
                             <Gavel className={cn("h-5 w-5", project.managerFeedback ? "text-yellow-600" : "text-blue-600")} />
                             <span className="sr-only">Revisar Cotización</span>
                           </Button>
                        )}
                        {isStagnant && (
                          <Button variant="ghost" size="icon" onClick={() => handleStagnationClick(project)} title="CRÍTICO: Proyecto Estancado" disabled={!isInteractionAllowed}>
                            <AlertCircle className="h-5 w-5 text-red-600 animate-pulse" />
                            <span className="sr-only">CRÍTICO: Proyecto Estancado</span>
                          </Button>
                        )}
                        {getNeedsAttention(project) && !isStagnant && (
                          <Button variant="ghost" size="icon" onClick={() => handleNeedsAttentionClick(project)} title="Necesita Atención" disabled={!isInteractionAllowed}>
                            <AlertTriangle className="h-5 w-5 text-yellow-600" />
                            <span className="sr-only">Necesita Atención</span>
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0" disabled={!isInteractionAllowed}>
                              <span className="sr-only">Abrir menú</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleSimulateUpload(project)} disabled={!isInteractionAllowed || (project.quoteUploaded && !project.managerFeedback) || project.status === 'REVISION_GERENCIAL'}>
                              <FileUp className="mr-2 h-4 w-4" />
                              Cargar Cotización
                            </DropdownMenuItem>
                            {isManager && (
                              <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteProject(project.id)} disabled={!isInteractionAllowed}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Eliminar Proyecto
                              </DropdownMenuItem>
                            )}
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
      {currentUserProfile && (
        <AddProjectDialog 
          open={isAddDialogOpen} 
          onOpenChange={setAddDialogOpen} 
          onAddProject={onAddProject} 
          currentUserProfile={currentUserProfile}
        />
      )}
      {selectedProject && <AiSuggestionModal open={isAiModalOpen} onOpenChange={setAiModalOpen} project={selectedProject} />}
      {selectedProject && <StagnationAuditModal open={isStagnationModalOpen} onOpenChange={setStagnationModalOpen} project={selectedProject} onSave={handleSaveAuditLog} />}
      {selectedProject && isManager && <ReviewQuoteModal open={isReviewQuoteModalOpen} onOpenChange={setReviewQuoteModalOpen} project={selectedProject} onApproveQuote={handleApproveQuote} onSendBackQuote={handleSendBackQuote} />}
      {selectedProject && isManager && <SetPriorityModal open={isSetPriorityModalOpen} onOpenChange={setSetPriorityModalOpen} project={selectedProject} onSetPriority={handlePriorityChange} />}
      {selectedProject && <LossAuditModal open={isLossAuditModalOpen} onOpenChange={setLossAuditModalOpen} project={selectedProject} onSave={handleSaveLossAudit} />}
    </>
  );
}

    