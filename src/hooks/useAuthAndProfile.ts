import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { db, type FitnessGoal, type PlayerProfile } from '../db/fitquestDb';

interface SignUpOptions {
  email: string;
  password: string;
  username?: string;
  fitnessGoal?: FitnessGoal;
}

export function useAuthAndProfile() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Flush queued offline profile updates when online
  const flushPendingSyncs = useCallback(async (userId: string) => {
    if (!navigator.onLine) return;

    const queued = await db.pendingSyncs
      .where('user_id')
      .equals(userId)
      .sortBy('created_at');

    if (queued.length === 0) return;

    // 1. Merge non-gold patches in chronological order
    const mergedPatch = queued.reduce<Partial<PlayerProfile>>((acc, entry) => {
      const { gold: _ignoredGold, ...rest } = entry.patch;
      return { ...acc, ...rest };
    }, {});

    // 2. Sum offline gold deltas instead of overwriting with a stale absolute value
    const totalGoldDelta = queued.reduce(
      (sum, entry) => sum + (Number(entry.gold_delta) || 0),
      0
    );

    if (totalGoldDelta !== 0) {
      const { data: latestRow, error: readError } = await supabase
        .from('profiles')
        .select('gold')
        .eq('id', userId)
        .single();

      if (readError) return; // Keep queue intact and retry next sync

      const remoteGold = Number.isFinite(Number(latestRow?.gold))
        ? Number(latestRow.gold)
        : 0;

      mergedPatch.gold = Math.max(0, remoteGold + totalGoldDelta);
    }

    if (Object.keys(mergedPatch).length === 0) return;

    const { error: updateError } = await supabase
      .from('profiles')
      .update(mergedPatch)
      .eq('id', userId);

    if (!updateError) {
      const idsToDelete = queued
        .map((item) => item.id)
        .filter((id): id is number => typeof id === 'number');
      await db.pendingSyncs.bulkDelete(idsToDelete);
    }
  }, []);

  // Load cached profile from Dexie first, then refresh from Supabase
  const loadProfile = useCallback(
    async (currentUser: User) => {
      setError(null);

      try {
        const cached = await db.profiles.get(currentUser.id);
        if (cached) {
          setProfile(cached);
        }

        if (!navigator.onLine) {
          setLoading(false);
          return;
        }

        setSyncing(true);
        await flushPendingSyncs(currentUser.id);

        const { data, error: fetchError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', currentUser.id)
          .single();

        if (fetchError) {
          throw fetchError;
        }

        if (data) {
          const raw = data as PlayerProfile;
          const remoteProfile: PlayerProfile = {
            ...raw,
            gold: Number.isFinite(Number(raw.gold)) ? Number(raw.gold) : 0,
          };
          await db.profiles.put(remoteProfile);
          setProfile(remoteProfile);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load profile';
        setError(message);
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    },
    [flushPendingSyncs]
  );

  // Save profile changes locally right away, then sync or queue offline
  const updateProfile = useCallback(
    async (patch: Partial<PlayerProfile>) => {
      if (!user) return;
      setError(null);

      const currentLocal = profile ?? (await db.profiles.get(user.id));
      if (!currentLocal) return;

      const optimistic: PlayerProfile = { ...currentLocal, ...patch };
      await db.profiles.put(optimistic);
      setProfile(optimistic);

      const goldDelta =
        typeof patch.gold === 'number'
          ? patch.gold - Number(currentLocal.gold ?? 0)
          : undefined;

      if (!navigator.onLine) {
        await db.pendingSyncs.add({
          user_id: user.id,
          patch,
          gold_delta: goldDelta,
          created_at: Date.now(),
        });
        return;
      }

      setSyncing(true);
      const { error: updateError } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id);

      setSyncing(false);

      if (updateError) {
        await db.pendingSyncs.add({
          user_id: user.id,
          patch,
          gold_delta: goldDelta,
          created_at: Date.now(),
        });
        setError(updateError.message);
      }
    },
    [user, profile]
  );

  const signUp = useCallback(
    async ({ email, password, username, fitnessGoal = 'wellness' }: SignUpOptions) => {
      setError(null);
      setLoading(true);
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
            fitness_goal: fitnessGoal,
          },
        },
      });
      setLoading(false);
      if (signUpError) {
        setError(signUpError.message);
        throw signUpError;
      }
    },
    []
  );

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (signInError) {
      setError(signInError.message);
      throw signInError;
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    const currentId = user?.id;
    await supabase.auth.signOut();
    if (currentId) {
      await db.profiles.delete(currentId);
    }
    setProfile(null);
  }, [user?.id]);

  // Listen to auth state changes and initial session
  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const initialSession = data.session ?? null;
      setSession(initialSession);
      setUser(initialSession?.user ?? null);

      if (initialSession?.user) {
        void loadProfile(initialSession.user);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        setLoading(true);
        void loadProfile(nextSession.user);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Re-sync automatically when connection comes back
  useEffect(() => {
    if (!user) return;
    const handleOnline = () => {
      void loadProfile(user);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user, loadProfile]);

  return {
    session,
    user,
    profile,
    loading,
    syncing,
    error,
    signUp,
    signIn,
    signOut,
    updateProfile,
    refreshProfile: () => (user ? loadProfile(user) : Promise.resolve()),
  };
}