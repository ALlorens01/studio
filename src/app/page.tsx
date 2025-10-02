"use client";

import { useState } from 'react';
import AppHeader from '@/components/app-header';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');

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
            <ProjectDashboard />
          </TabsContent>
          <TabsContent value="reporting">
            <ReportingView onNavigateToDashboard={() => setActiveTab('dashboard')} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
