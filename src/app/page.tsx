
"use client";

import { useState, useCallback } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { useAuth } from '@/firebase/provider';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';

import AppHeader from '@/components/app-header';
import DataProvider from '@/components/data-provider';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import RoleSelectionModal from '@/components/role-selection-modal';
import type { UserProfile } from '@/lib/types';


export default function Home() {
  const { user, profile: userProfile, isLoading: isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    if (!auth) return;
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
      const errorMessage = error instanceof Error ? error.message : "Could not log in with Google. Please try again.";
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: errorMessage,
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
  
  if (isUserLoading) {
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

  // Once user and profile are loaded, delegate data-fetching to DataProvider
  return (
    <div className="flex min-h-screen w-full flex-col">
      <AppHeader userProfile={userProfile} onLogout={handleLogout} />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <DataProvider userProfile={userProfile} />
      </main>
    </div>
  );
}

