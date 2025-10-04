
"use client";

import { useState, useMemo } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  const firestore = useFirestore();

  const projectsQuery = useMemoFirebase(() => {
    if (!firestore || !userProfile?.role) {
      return null;
    }
    if (userProfile.role === 'manager') {
      return collection(firestore, 'projects');
    }
    if (userProfile.role === 'sales') {
      return query(
        collection(firestore, 'projects'),
        where('assignedTo.id', '==', userProfile.uid)
      );
    }
    return null;
  }, [firestore, userProfile?.uid, userProfile?.role]);

  const { data: projects, isLoading: areProjectsLoading } = useCollection<Project>(projectsQuery);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    // Add a timer to remove the highlight after a few seconds
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
  if (!userProfile.role) {
     return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4">Finalizing profile...</p>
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
          projects={projects || []}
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
