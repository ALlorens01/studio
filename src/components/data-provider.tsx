
"use client";

import { useState, useCallback } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { addDoc, collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { addNotification } from '@/lib/notifications';


interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  const isManager = userProfile.role === 'manager';
  
  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    // Add a timer to remove the highlight after a few seconds
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
    const handleUpdateProject = useCallback((updatedProject: Partial<Project> & { id: string }) => {
    if (!firestore) return;
    const projectRef = doc(firestore, 'projects', updatedProject.id);
    // Also update the last interaction date on any update
    const updateData = { ...updatedProject, lastInteractionDate: new Date().toISOString() };
    setDocumentNonBlocking(projectRef, updateData, { merge: true });
  }, [firestore]);


  const handleAddProject = useCallback(async (newProjectData: Omit<Project, 'id'>) => {
    if (!firestore) return;
    const projectsCollection = collection(firestore, 'projects');
    
    try {
        const docRef = await addDoc(projectsCollection, newProjectData);
        // Set the ID field on the newly created document
        setDocumentNonBlocking(doc(firestore, 'projects', docRef.id), { id: docRef.id }, { merge: true });
        
        // Notify manager of new project for review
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


  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList className={`grid w-full ${isManager ? 'grid-cols-2 md:w-[400px]' : 'grid-cols-1 md:w-[200px]'}`}>
        <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
        {isManager && <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>}
      </TabsList>
      <TabsContent value="dashboard">
        <ProjectDashboard
          currentUserProfile={userProfile}
          onUpdateProject={handleUpdateProject}
          onAddProject={handleAddProject}
          highlightedProjectId={highlightedProjectId}
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
