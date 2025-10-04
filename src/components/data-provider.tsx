
"use client";

import { useState, useMemo, useEffect } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, Query, DocumentData } from 'firebase/firestore';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);
  const firestore = useFirestore();
  
  const [projectsQuery, setProjectsQuery] = useState<Query<DocumentData, DocumentData> | null>(null);

  useEffect(() => {
    if (firestore && userProfile?.uid && userProfile.role) {
      if (userProfile.role === 'manager') {
        setProjectsQuery(collection(firestore, 'projects'));
      } else if (userProfile.role === 'sales') {
        setProjectsQuery(query(
          collection(firestore, 'projects'),
          where('assignedTo.id', '==', userProfile.uid)
        ));
      } else {
        setProjectsQuery(null);
      }
    } else {
      setProjectsQuery(null);
    }
  }, [firestore, userProfile.uid, userProfile.role]);


  const { data: projectsData, isLoading: areProjectsLoading } = useCollection<Project>(projectsQuery);

  const projects = useMemo(() => projectsData || [], [projectsData]);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
  if (!projectsQuery || areProjectsLoading) {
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

