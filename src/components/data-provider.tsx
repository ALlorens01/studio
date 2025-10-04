
"use client";

import { useState, useMemo, useEffect } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, Query } from 'firebase/firestore';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);
  const firestore = useFirestore();

  // 1. queryToRun starts as null. No query is run on initial render.
  const [queryToRun, setQueryToRun] = useState<Query | null>(null);

  // 2. This effect runs only when userProfile is stable and loaded.
  useEffect(() => {
    if (firestore && userProfile.uid && userProfile.role) {
      if (userProfile.role === 'manager') {
        setQueryToRun(collection(firestore, 'projects'));
      } else if (userProfile.role === 'sales') {
        setQueryToRun(query(
          collection(firestore, 'projects'),
          where('assignedTo.id', '==', userProfile.uid)
        ));
      }
    }
  }, [firestore, userProfile.uid, userProfile.role]);
  
  // 3. useCollection is only given a non-null query after the effect above runs.
  const { data: projects, isLoading: areProjectsLoading } = useCollection<Project>(queryToRun);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
  // 4. A clear loading state is shown while the query is being prepared or running.
  if (areProjectsLoading || !queryToRun) {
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
          isLoading={areProjectsLoading}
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
