
"use client";

import { useState, useMemo, useEffect } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { collection, query, where, Query, DocumentData, getDocs } from 'firebase/firestore';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);
  const firestore = useFirestore();
  
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      if (!firestore || !userProfile.role) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      let projectsQuery: Query<DocumentData, DocumentData>;

      if (userProfile.role === 'manager') {
        projectsQuery = collection(firestore, 'projects');
      } else { // 'sales'
        projectsQuery = query(
          collection(firestore, 'projects'),
          where('assignedTo.id', '==', userProfile.uid)
        );
      }

      try {
        const querySnapshot = await getDocs(projectsQuery);
        const projectsData = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Project[];
        setProjects(projectsData);
      } catch (error) {
        console.error("Error fetching projects:", error);
        // Let the error boundary catch and display it
        throw error;
      } finally {
        setIsLoading(false);
      }
    };

    fetchProjects();
  }, [firestore, userProfile.uid, userProfile.role]);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
  if (isLoading) {
     return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const isManager = userProfile.role === 'manager';

  return (
      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
      <TabsList className={`grid w-full ${isManager ? 'grid-cols-2 md:w-[400px]' : 'grid-cols-1 md:w-[200px]'}`}>
        <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
        {isManager && <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>}
      </TabsList>
      <TabsContent value="dashboard">
        <ProjectDashboard
          currentUserProfile={userProfile}
          highlightedProjectId={highlightedProjectId}
          initialProjects={projects}
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
            projects={projects || []}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
