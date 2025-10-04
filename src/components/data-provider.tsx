
"use client";

import { useState, useMemo, useEffect } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where, Query, DocumentData } from 'firebase/firestore';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);
  const firestore = useFirestore();

  // The query will start as null and will only be set when we have a valid user profile.
  const [projectsQuery, setProjectsQuery] = useState<Query<DocumentData, DocumentData> | null>(null);

  // This effect will run whenever the userProfile changes.
  // It is responsible for creating the correct query based on the user's role.
  useEffect(() => {
    if (firestore && userProfile?.uid && userProfile.role) {
      if (userProfile.role === 'manager') {
        // Managers can see all projects.
        setProjectsQuery(collection(firestore, 'projects'));
      } else if (userProfile.role === 'sales') {
        // Salespeople can only see projects assigned to them.
        setProjectsQuery(query(
          collection(firestore, 'projects'),
          where('assignedTo.id', '==', userProfile.uid)
        ));
      }
    } else {
      // If there's no valid profile, ensure the query is null.
      setProjectsQuery(null);
    }
  }, [firestore, userProfile]); // Dependencies ensure this runs only when needed.

  // The useCollection hook will now only run when projectsQuery is not null.
  const { data: projects, isLoading: areProjectsLoading } = useCollection<Project>(projectsQuery);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000); 
  };
  
  // Show a loading indicator if we are waiting for the query to be built or the data to be fetched.
  if (areProjectsLoading || !projectsQuery) {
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
