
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
  const [salesTeam, setSalesTeam] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const handleNavigateToProject = (projectId: string) => {
    setActiveTab('dashboard');
    // The highlighting logic will now live inside ProjectDashboard
  };
  
  const isManager = userProfile.role === 'manager';

  const usersQuery = useMemo(() => {
    // Only create the query if we know for sure the user is a manager.
    if (isManager && firestore) {
      return query(collection(firestore, 'users'), where('role', '==', 'sales'));
    }
    return null;
  }, [isManager, firestore]);

  useEffect(() => {
    // If the user is not a manager, we are done loading.
    if (!isManager) {
      setIsLoading(false);
      return;
    }
    
    // If the user is a manager, but the query isn't ready (e.g. firestore not initialized), wait.
    if (!usersQuery) {
        setIsLoading(false); // Not a manager or no firestore, stop loading
        return;
    }

    // At this point, we are a manager and have a query, so start listening.
    setIsLoading(true);
    const unsubscribe = onSnapshot(usersQuery, (snapshot) => {
      const usersData = snapshot.docs.map(doc => doc.data() as UserProfile);
      const sales = usersData.map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
      setSalesTeam(sales);
      setIsLoading(false);
    }, (error) => {
       const permissionError = new FirestorePermissionError({
        path: 'users',
        operation: 'list',
      });
      errorEmitter.emit('permission-error', permissionError);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [isManager, usersQuery]);
  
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
          salesTeam={salesTeam}
        />
      </TabsContent>
      {isManager && (
        <TabsContent value="reporting">
          <ReportingView 
            onNavigateToProject={handleNavigateToProject}
            currentUserProfile={userProfile}
            salesTeam={salesTeam}
          />
        </TabsContent>
      )}
    </Tabs>
  );
}
