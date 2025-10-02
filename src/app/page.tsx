
"use client";

import { useState } from 'react';
import AppHeader from '@/components/app-header';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import type { Priority } from '@/lib/types';

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  // Move filter state to the parent component
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all');

  const handleNavigateToProject = (projectId: string) => {
    // Reset filters here before switching tabs
    setSearchQuery('');
    setFilterAssignee('all');
    setFilterPriority('all');

    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    // Reset after a short delay to allow the dashboard to render and highlight
    setTimeout(() => setHighlightedProjectId(null), 2000);
  };

  return (
    <div className="flex min-h-screen w-full flex-col">
      <AppHeader />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 md:w-[400px]">
            <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
            <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard">
            <ProjectDashboard
              highlightedProjectId={highlightedProjectId}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filterAssignee={filterAssignee}
              setFilterAssignee={setFilterAssignee}
              filterPriority={filterPriority}
              setFilterPriority={setFilterPriority}
            />
          </TabsContent>
          <TabsContent value="reporting">
            <ReportingView onNavigateToProject={handleNavigateToProject} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
