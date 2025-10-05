
"use client";

import { useState } from 'react';
import { useUser, initiateEmailSignUp, initiateEmailSignIn } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { useAuth, useFirestore } from '@/firebase/provider';
import { doc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import AppHeader from '@/components/app-header';
import DataProvider from '@/components/data-provider';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import RoleSelectionModal from '@/components/role-selection-modal';
import type { UserProfile } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { BotMessageSquare } from 'lucide-react';

const COMPANY_DOMAIN = '@ciclo.pro';
const emailValidation = (email: string) => email.endsWith(COMPANY_DOMAIN);

const signUpSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().email({ message: "Please enter a valid email." }).refine(emailValidation, {
    message: `Only emails from the ${COMPANY_DOMAIN} domain are allowed.`
  }),
  password: z.string().min(6, { message: "Password must be at least 6 characters." }),
});

const signInSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }).refine(emailValidation, {
    message: `Only emails from the ${COMPANY_DOMAIN} domain are allowed.`
  }),
  password: z.string().min(1, { message: "Password is required." }),
});


export default function Home() {
  const { user, profile: userProfile, isLoading: isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);

  const signUpForm = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const signInForm = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleGoogleLogin = async () => {
    if (!auth) return;
    setIsGoogleLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const userEmail = result.user.email;
      if (userEmail && emailValidation(userEmail)) {
        // Email is valid, proceed as normal.
      } else {
        // Email is not from the allowed domain
        await signOut(auth);
        toast({
            variant: "destructive",
            title: "Acceso Denegado",
            description: `Solo se permiten cuentas de Google con el dominio ${COMPANY_DOMAIN}.`
        });
      }
    } catch (error) {
      console.error("Login failed:", error);
      const errorMessage = error instanceof Error ? error.message : "Could not log in with Google. Please try again.";
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: errorMessage,
      });
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };
  
  const handleSignUp = async (values: z.infer<typeof signUpSchema>) => {
    if (!auth) return;
    setIsEmailLoading(true);
    try {
        await initiateEmailSignUp(auth, values.email, values.password);
        // Note: The useUser hook will eventually get the new user.
        // We can't immediately create the user profile here because the user object
        // isn't available right away. We'll rely on the RoleSelectionModal to
        // create the profile, which now also needs to handle setting the displayName.
    } catch (error) {
         console.error("Sign up failed:", error);
         const errorMessage = error instanceof Error ? error.message : "Could not sign up. Please try again.";
         toast({
            variant: "destructive",
            title: "Sign Up Failed",
            description: errorMessage,
         });
    } finally {
        setIsEmailLoading(false);
    }
  };
  
  const handleSignIn = async (values: z.infer<typeof signInSchema>) => {
      if (!auth) return;
      setIsEmailLoading(true);
      try {
        await initiateEmailSignIn(auth, values.email, values.password);
      } catch (error) {
           console.error("Sign in failed:", error);
           const errorMessage = error instanceof Error ? error.message : "Could not sign in. Please try again.";
           toast({
              variant: "destructive",
              title: "Sign In Failed",
              description: errorMessage,
           });
      } finally {
          setIsEmailLoading(false);
      }
  };


  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const handleSetRole = (role: 'sales' | 'manager') => {
    if (!user || !firestore) return;
    const userDocRef = doc(firestore, 'users', user.uid);

    // For email sign-up, displayName might be null initially.
    // Let's try to get it from the sign-up form, but that state is lost.
    // A better approach is to ask for it, or use the email prefix.
    // For now, let's handle the case where a displayName might be missing from the user object.
    const displayName = user.displayName || signUpForm.getValues('name') || user.email?.split('@')[0] || 'Anonymous';


    const newUserProfile: UserProfile = {
      uid: user.uid,
      email: user.email!,
      displayName: displayName,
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
        <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
            <div className="flex items-center gap-2 text-2xl font-semibold">
              <BotMessageSquare className="h-10 w-10 text-primary" />
              <h1 className="font-headline text-4xl">Ciclo Pro</h1>
            </div>
            <p className="text-muted-foreground">AI-Powered Sales Management.</p>
            
            <Card className="w-full">
              <CardHeader>
                <Button onClick={handleGoogleLogin} disabled={isGoogleLoggingIn} size="lg" className="w-full">
                  {isGoogleLoggingIn ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512"><path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 126 21.2 172.9 60.1l-63.8 63.8C324.5 97.4 289.3 80 248 80c-82.8 0-150 67.2-150 150s67.2 150 150 150c94.9 0 131.3-64.1 135.2-98.4H248v-65.6h239.2c1.2 12.8 1.8 27.2 1.8 41.8z"></path></svg>
                  )}
                  Login with Google
                </Button>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="signin" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="signin">Sign In</TabsTrigger>
                    <TabsTrigger value="signup">Sign Up</TabsTrigger>
                  </TabsList>
                  <TabsContent value="signin">
                     <Form {...signInForm}>
                        <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4 pt-4 text-left">
                          <FormField control={signInForm.control} name="email" render={({ field }) => (
                            <FormItem><FormLabel>Email</FormLabel><FormControl><Input placeholder={`email${COMPANY_DOMAIN}`} {...field} /></FormControl><FormMessage /></FormItem>
                          )}/>
                          <FormField control={signInForm.control} name="password" render={({ field }) => (
                            <FormItem><FormLabel>Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                          )}/>
                          <Button type="submit" className="w-full" disabled={isEmailLoading}>
                            {isEmailLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Sign In
                          </Button>
                        </form>
                      </Form>
                  </TabsContent>
                  <TabsContent value="signup">
                     <Form {...signUpForm}>
                        <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-4 pt-4 text-left">
                           <FormField control={signUpForm.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                          )}/>
                          <FormField control={signUpForm.control} name="email" render={({ field }) => (
                            <FormItem><FormLabel>Email</FormLabel><FormControl><Input placeholder={`email${COMPANY_DOMAIN}`} {...field} /></FormControl><FormMessage /></FormItem>
                          )}/>
                          <FormField control={signUpForm.control} name="password" render={({ field }) => (
                            <FormItem><FormLabel>Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                          )}/>
                           <Button type="submit" className="w-full" disabled={isEmailLoading}>
                            {isEmailLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Create Account
                          </Button>
                        </form>
                      </Form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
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


    