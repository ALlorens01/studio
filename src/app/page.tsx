
"use client";

import { useState, useCallback, useMemo } from 'react';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { doc, setDoc, collection, serverTimestamp, addDoc } from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { useAuth } from '@/firebase/provider';
import { setDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase/non-blocking-updates';


import AppHeader from '@/components/app-header';
import ProjectDashboard from '@/components/project-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ReportingView from '@/components/reporting-view';
import type { Project, Priority, User, UserProfile } from '@/lib/types';
import { addNotification } from '@/lib/notifications';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import RoleSelectionModal from '@/components/role-selection-modal';
import { formatISO } from 'date-fns';


export default function Home() {
  const { user, profile: userProfile, isLoading: isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [highlightedProjectId, setHighlightedProjectId] = useState<string | null>(null);

  const projectsCollection = useMemoFirebase(() => firestore ? collection(firestore, 'projects') : null, [firestore]);
  const { data: projects, isLoading: areProjectsLoading } = useCollection<Project>(projectsCollection);

  const isManager = userProfile?.role === 'manager';

  const usersCollection = useMemoFirebase(() => (firestore && isManager) ? collection(firestore, 'users') : null, [firestore, isManager]);
  const { data: users, isLoading: areUsersLoading } = useCollection<UserProfile>(usersCollection);

  const handleLogin = async () => {
    if (!auth) return;
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: "Could not log in with Google. Please try again.",
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const handleSetRole = (role: 'sales' | 'manager') => {
    if (!user || !firestore) return;
    const userDocRef = doc(firestore, 'users', user.uid);
    const newUserProfile: UserProfile = {
      uid: user.uid,
      email: user.email!,
      displayName: user.displayName || 'Anonymous',
      photoURL: user.photoURL || `https://i.pravatar.cc/40?u=${user.uid}`,
      role: role,
    };
    
    setDocumentNonBlocking(userDocRef, newUserProfile, { merge: true });

    toast({
      title: "Role Saved",
      description: `Your role has been set to ${role}.`,
    });
  };


  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all');

  const handleNavigateToProject = (projectId: string) => {
    setSearchQuery('');
    setFilterAssignee('all');
    setFilterPriority('all');
    setActiveTab('dashboard');
    setHighlightedProjectId(projectId);
    setTimeout(() => setHighlightedProjectId(null), 2000);
  };

  const handleUpdateProject = useCallback((updatedProject: Project) => {
    if (!firestore) return;
    const projectRef = doc(firestore, 'projects', updatedProject.id);
    setDocumentNonBlocking(projectRef, updatedProject, { merge: true });
  }, [firestore]);


  const handleAddProject = async (newProjectData: Omit<Project, 'id'>) => {
      if (!projectsCollection || !firestore) return;
      try {
          const docRef = await addDocumentNonBlocking(projectsCollection, newProjectData);
          if (docRef) {
              const projectWithId = { ...newProjectData, id: docRef.id };
              // Now update the document with its own ID
              await setDocumentNonBlocking(doc(firestore, 'projects', docRef.id), { id: docRef.id }, { merge: true });
              
              addNotification({
                  id: `new-proj-${projectWithId.id}`,
                  type: 'new_project',
                  message: `Nuevo proyecto '${projectWithId.quoteTitle}' para ${projectWithId.clientName} está listo para su revisión.`,
                  projectId: projectWithId.id,
                  requestor: projectWithId.assignedTo as User,
                  date: new Date().toISOString(),
                  read: false,
              });

              toast({
                  title: 'Proyecto Enviado a Revisión',
                  description: `${newProjectData.clientName} ha sido añadido y está pendiente de revisión gerencial.`,
              });
          }
      } catch (e) {
          console.error("Failed to add project", e);
          toast({
              variant: 'destructive',
              title: 'Error al Añadir Proyecto',
              description: 'No se pudo crear el nuevo proyecto. Por favor, inténtelo de nuevo.',
          });
      }
  };
  
  const salesTeam = useMemo(() => {
    if (isManager) {
      return users ? users.filter(u => u.role === 'sales').map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL })) : [];
    }
    if (userProfile) {
      return [{id: userProfile.uid, name: userProfile.displayName, avatarUrl: userProfile.photoURL}];
    }
    return [];
  }, [users, isManager, userProfile]);


  const isLoading = isUserLoading || areProjectsLoading || (isManager && areUsersLoading);

  if (isLoading && user) {
     return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-6 text-center">
            <h1 className="text-3xl font-bold tracking-tight font-headline">Sales Management Assistant</h1>
            <p className="text-muted-foreground">Please log in to continue.</p>
            <Button onClick={handleLogin} disabled={isLoggingIn} size="lg">
              {isLoggingIn ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512"><path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 126 21.2 172.9 60.1l-63.8 63.8C324.5 97.4 289.3 80 248 80c-82.8 0-150 67.2-150 150s67.2 150 150 150c94.9 0 131.3-64.1 135.2-98.4H248v-65.6h239.2c1.2 12.8 1.8 27.2 1.8 41.8z"></path></svg>
              )}
              Login with Google
            </Button>
        </div>
      </div>
    );
  }
  
  if (!userProfile?.role) {
    return <RoleSelectionModal onSelectRole={handleSetRole} />;
  }

  return (
    <div className="flex min-h-screen w-full flex-col">
      <AppHeader userProfile={userProfile} onLogout={handleLogout} />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className={`grid w-full ${userProfile.role === 'manager' ? 'grid-cols-2 md:w-[400px]' : 'grid-cols-1 md:w-[200px]'}`}>
            <TabsTrigger value="dashboard">Panel de Proyectos</TabsTrigger>
            {userProfile.role === 'manager' && <TabsTrigger value="reporting">Vista de Informes</TabsTrigger>}
          </TabsList>
          <TabsContent value="dashboard">
            <ProjectDashboard
              projects={projects || []}
              users={salesTeam}
              currentUserProfile={userProfile}
              onUpdateProject={handleUpdateProject}
              onAddProject={handleAddProject}
              highlightedProjectId={highlightedProjectId}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filterAssignee={filterAssignee}
              setFilterAssignee={setFilterAssignee}
              filterPriority={filterPriority}
              setFilterPriority={setFilterPriority}
            />
          </TabsContent>
          {userProfile.role === 'manager' && (
            <TabsContent value="reporting">
              <ReportingView 
                projects={projects || []}
                users={salesTeam} 
                onNavigateToProject={handleNavigateToProject}
              />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
}
