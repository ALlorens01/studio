
"use client";

import { useState, useCallback } from 'react';
import AppHeader from '@/components/app-header';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import type { Project, Priority, User } from '@/lib/types';
import { projects as initialProjects, users as initialUsers } from '@/lib/data';
import { addNotification } from '@/lib/notifications';
import { useToast } from '@/hooks/use-toast';


export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  // State lifted from child components
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [users, setUsers] = useState<User[]>(initialUsers);
  
  const { toast } = useToast();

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
  
  const handleUpdateProject = useCallback(
    (updatedProject: Project) => {
      setProjects((prevProjects) =>
        prevProjects.map((p) =>
          p.id === updatedProject.id ? updatedProject : p
        )
      );
    },
    []
  );

  const handleAddProject = (newProjectData: Omit<Project, 'id'>) => {
    const projectWithId = { ...newProjectData, id: `proj-${Date.now()}` };
    setProjects((prev) => [projectWithId, ...prev]);

    addNotification({
        id: `new-proj-${projectWithId.id}`,
        type: 'new_project',
        message: `Nuevo proyecto '${projectWithId.quoteTitle}' para ${projectWithId.clientName} está listo para su revisión.`,
        projectId: projectWithId.id,
        requestor: projectWithId.assignedTo, 
        date: new Date().toISOString(),
        read: false,
    });

    toast({
      title: 'Proyecto Enviado a Revisión',
      description: `${newProjectData.clientName} ha sido añadido y está pendiente de revisión gerencial.`,
    });
  };

  const handleAddUser = (name: string) => {
    const newUser: User = {
      id: `user-${Date.now()}`,
      name,
      avatarUrl: `https://i.pravatar.cc/40?u=user-${Date.now()}`,
    };
    setUsers(prev => [...prev, newUser]);
    toast({
      title: 'Empleado Añadido',
      description: `${name} ha sido añadido al equipo.`,
    });
  };

  const handleDeleteUser = (userId: string, reassignToUserId?: string) => {
    const userToDelete = users.find(u => u.id === userId);
    if (!userToDelete) return;

    if (reassignToUserId) {
        const toUser = users.find(u => u.id === reassignToUserId);
        if (!toUser) return;

        setProjects(prev =>
            prev.map(p => p.assignedTo.id === userId ? {...p, assignedTo: toUser} : p)
        );
        toast({
          title: 'Proyectos Reasignados',
          description: `Los proyectos de ${userToDelete.name} han sido reasignados a ${toUser.name}.`,
      });
    }

    setUsers(prev => prev.filter(u => u.id !== userId));
    toast({
        title: 'Empleado Eliminado',
        description: `${userToDelete.name} ha sido eliminado del equipo.`,
    });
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
              projects={projects}
              users={users}
              onUpdateProject={handleUpdateProject}
              onAddProject={handleAddProject}
              onAddUser={handleAddUser}
              onDeleteUser={handleDeleteUser}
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
            <ReportingView 
              projects={projects} 
              users={users} 
              onNavigateToProject={handleNavigateToProject} 
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
