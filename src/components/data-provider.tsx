
"use client";

import { useState, useEffect } from 'react';
import type { UserProfile, Project, User } from '@/lib/types';
import ProjectDashboard from '@/components/project-dashboard';
import ReportingView from '@/components/reporting-view';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { collection, query, onSnapshot } from 'firebase/firestore';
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
    if (!firestore) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const cleanupFunctions: (() => void)[] = [];

    // All authenticated users can view all projects according to the latest security rules.
    const projectsQuery = query(collection(firestore, 'projects'));
    const unsubscribeProjects = onSnapshot(projectsQuery, 
      (snapshot) => {
        const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        setProjects(projectsData);
        // If user is not a manager, we are done loading after fetching projects.
        if (!isManager) {
          setIsLoading(false);
        }
      },
      (error) => {
        const permissionError = new FirestorePermissionError({ path: 'projects', operation: 'list' });
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      }
    );
    cleanupFunctions.push(unsubscribeProjects);

    // Fetch all users ONLY if the current user is a manager.
    if (isManager) {
        const usersQuery = query(collection(firestore, 'users'));
        const unsubscribeUsers = onSnapshot(usersQuery,
          (snapshot) => {
            const usersData = snapshot.docs.map(doc => doc.data() as UserProfile);
            // Filter for sales team members
            const sales = usersData
                .filter(u => u.role === 'sales')
                .map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
            setSalesTeam(sales);
            // For managers, loading is complete after fetching both projects and users.
            setIsLoading(false);
          },
          (error) => {
              const permissionError = new FirestorePermissionError({ path: 'users', operation: 'list' });
              errorEmitter.emit('permission-error', permissionError);
              setIsLoading(false);
          }
        );
        cleanupFunctions.push(unsubscribeUsers);
    } else {
        // If not a manager, ensure salesTeam is empty and stop loading.
        setSalesTeam([]);
    }

    // Cleanup listeners on component unmount
    return () => {
        cleanupFunctions.forEach(cleanup => cleanup());
    };
  }, [firestore, isManager]); // Dependency array ensures this runs when firestore or role changes.


  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    // Highlighting logic will be handled within ProjectDashboard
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
