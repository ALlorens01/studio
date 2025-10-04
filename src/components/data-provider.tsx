
"use client";

import { useState, useCallback, useMemo } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, addDoc, doc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import type { Project, UserProfile, User } from '@/lib/types';
import { addNotification } from '@/lib/notifications';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  const isManager = userProfile.role === 'manager';

  const projectsQuery = useMemoFirebase(() => {
    if (!firestore || !userProfile.role) { // Explicitly wait for the role
        return null;
    }
    
    if (isManager) {
        return collection(firestore, 'projects');
    } else {
        return query(
            collection(firestore, 'projects'),
            where('assignedTo.id', '==', userProfile.uid)
        );
    }
  }, [firestore, userProfile.role, userProfile.uid, isManager]);

  const { data: projects, isLoading: areProjectsLoading } = useCollection<Project>(projectsQuery);
  
  const usersQuery = useMemoFirebase(() => {
    if (firestore && isManager) {
      return collection(firestore, 'users');
    }
    return null;
  }, [firestore, isManager]);

  const { data: usersData, isLoading: areUsersLoading } = useCollection<UserProfile>(usersQuery);

  const salesTeam = useMemo((): User[] => {
    if (isManager && usersData) {
      return usersData
        .filter(u => u.role === 'sales')
        .map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
    }
    // For a sales user, the "team" is just themselves.
    if (!isManager && userProfile) {
        return [{
          id: userProfile.uid,
          name: userProfile.displayName,
          avatarUrl: userProfile.photoURL,
        }];
    }
    return [];
  }, [isManager, usersData, userProfile]);


  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000);
  };

  const handleUpdateProject = useCallback((updatedProject: Partial<Project> & { id: string }) => {
    if (!firestore) return;
    const projectRef = doc(firestore, 'projects', updatedProject.id);
    const updateData = { ...updatedProject, lastInteractionDate: new Date().toISOString() };
    setDocumentNonBlocking(projectRef, updateData, { merge: true });
  }, [firestore]);


  const handleAddProject = useCallback(async (newProjectData: Omit<Project, 'id'>) => {
    if (!firestore) return;
    const projectsCollection = collection(firestore, 'projects');
    
    try {
        const docRef = await addDoc(projectsCollection, newProjectData);
        setDocumentNonBlocking(doc(firestore, 'projects', docRef.id), { id: docRef.id }, { merge: true });
        
        addNotification({
            id: `new-proj-${docRef.id}`,
            type: 'new_project',
            message: `Nuevo proyecto '${newProjectData.quoteTitle}' para ${newProjectData.clientName} está listo para su revisión.`,
            projectId: docRef.id,
            requestor: {
                id: userProfile.uid,
                name: userProfile.displayName,
                avatarUrl: userProfile.photoURL,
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
  }, [firestore, userProfile, toast]);
  
  if (areProjectsLoading || (isManager && areUsersLoading)) {
     return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList className={`grid w-full ${isManager ? 'grid-cols-2 md:w-[400px]' : 'grid-cols-1 md:w-[200px]'}`}>
        <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
        {isManager && <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>}
      </TabsList>
      <TabsContent value="dashboard">
        <ProjectDashboard
          projects={projects || []}
          currentUserProfile={userProfile}
          onUpdateProject={handleUpdateProject}
          onAddProject={handleAddProject}
          highlightedProjectId={highlightedProjectId}
          salesTeam={salesTeam}
          areUsersLoading={areUsersLoading}
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            projects={projects || []}
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
            salesTeam={salesTeam}
            areUsersLoading={areUsersLoading}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
