"use client";
import { useState, useEffect } from 'react';
import { useFirebase, useMemoFirebase } from '@/firebase/provider';
import { doc, onSnapshot } from 'firebase/firestore';
import type { UserProfile } from '@/lib/types';
import { onAuthStateChanged, type User } from 'firebase/auth';

/**
 * Interface for the return value of the useUser hook.
 * This combines Firebase Auth user with the Firestore user profile.
 */
export interface UseUserHookResult {
  user: User | null; // Raw Firebase Auth user
  profile: UserProfile | null; // Firestore profile data
  isLoading: boolean; // True if either auth state or profile is loading
  error: Error | null; // Any error from auth or Firestore
}

/**
 * A comprehensive hook to get the current user's auth state and Firestore profile.
 * It handles loading states and errors from both sources.
 *
 * @returns {UseUserHookResult} An object containing the user, their profile, loading state, and any errors.
 */
export const useUser = (): UseUserHookResult => {
  const { auth, firestore } = useFirebase();
  const [user, setUser] = useState<User | null>(null);
  const [isUserLoading, setIsUserLoading] = useState(true);
  const [userError, setUserError] = useState<Error | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<Error | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(true);
  
  useEffect(() => {
    if (!auth) return;
    const unsubscribeAuth = onAuthStateChanged(auth,
        (user) => {
            setUser(user);
            setIsUserLoading(false);
        },
        (error) => {
            setUserError(error);
            setIsUserLoading(false);
        }
    );
    return () => unsubscribeAuth();
  }, [auth]);

  const userProfileRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user]);

  useEffect(() => {
    if (!userProfileRef) {
      setProfile(null);
      setIsProfileLoading(false);
      return;
    }

    setIsProfileLoading(true);
    const unsubscribeProfile = onSnapshot(
      userProfileRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setProfile(snapshot.data() as UserProfile);
        } else {
          setProfile(null);
        }
        setProfileError(null);
        setIsProfileLoading(false);
      },
      (error) => {
        console.error("Error fetching user profile:", error);
        setProfileError(error);
        setProfile(null);
        setIsProfileLoading(false);
      }
    );

    return () => unsubscribeProfile();
  }, [userProfileRef]);

  // Consolidate loading and error states
  const isLoading = isUserLoading || (!!user && isProfileLoading);
  const error = userError || profileError;

  return {
    user,
    profile,
    isLoading,
    error,
  };
};
