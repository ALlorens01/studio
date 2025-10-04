
"use client";

import { useState, useEffect, useMemo } from 'react';
import type { UserProfile, Project, User } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import { Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';

interface DataProviderProps {
    userProfile: UserProfile;
}

export default function DataProvider({ userProfile }: DataProviderProps) {
  const firestore = useFirestore();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [projects, setProjects] = useState<Project[]>([]);
  const [salesTeam, setSalesTeam] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const isManager = userProfile.role === 'manager';

  useEffect(() => {
    if (!firestore || !userProfile.uid) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const projectsQuery = isManager
      ? query(collection(firestore, 'projects'))
      : query(collection(firestore, 'projects'), where('assignedTo.id', '==', userProfile.uid));

    const unsubscribeProjects = onSnapshot(projectsQuery, 
      (snapshot) => {
        const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        setProjects(projectsData);
        if (!isManager) setIsLoading(false);
      },
      (error) => {
        const permissionError = new FirestorePermissionError({ path: 'projects', operation: 'list' });
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      }
    );

    let unsubscribeUsers = () => {};
    if (isManager) {
        const usersQuery = query(collection(firestore, 'users'), where('role', '==', 'sales'));
        unsubscribeUsers = onSnapshot(usersQuery,
            (snapshot) => {
                const usersData = snapshot.docs.map(doc => doc.data() as UserProfile);
                const sales = usersData.map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
                setSalesTeam(sales);
                setIsLoading(false);
            },
            (error) => {
                const permissionError = new FirestorePermissionError({ path: 'users', operation: 'list' });
                errorEmitter.emit('permission-error', permissionError);
                setIsLoading(false);
            }
        );
    } else {
        setSalesTeam([]);
    }

    return () => {
      unsubscribeProjects();
      unsubscribeUsers();
    };
  }, [firestore, userProfile.uid, isManager]);


  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    // Highlighting logic is handled in ProjectDashboard
  };
  
  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
      <TabsList className={`grid w-full ${isManager ? 'grid-cols-2 md:w-[400px]' : 'grid-cols-1 md:w-[200px]'}`}>
        <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
        {isManager && <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>}
      </TabsList>
      <TabsContent value="dashboard">
        <ProjectDashboard
          currentUserProfile={userProfile}
          projects={projects}
          areProjectsLoading={isLoading}
          salesTeam={salesTeam}
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
            projects={projects}
            salesTeam={salesTeam}
            areProjectsLoading={isLoading}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
