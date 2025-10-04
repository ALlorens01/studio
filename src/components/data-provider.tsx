
"use client";

import { useState } from 'react';
import type { UserProfile, Project } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    // The highlighting logic will now live inside ProjectDashboard
  };
  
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
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
            projects={[]}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
