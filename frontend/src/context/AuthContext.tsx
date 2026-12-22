'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { User, UserSummary } from '@/types';

interface AuthContextValue {
  user: User | null;
  summary: UserSummary | null;
  loading: boolean;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  summary: null,
  loading: true,
  refreshUser: async () => null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfileAndSummary = useCallback(async (userId: string): Promise<User | null> => {
    const supabase = getSupabase();

    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, campus_id, department, phone, role, status, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (profErr || !profile || profile.status !== 'active') {
      if (profile && profile.status !== 'active') {
        await supabase.auth.signOut();
      }
      setUser(null);
      setSummary(null);
      return null;
    }

    const { data: sumData } = await supabase.rpc('get_my_summary');
    setUser(profile as User);
    setSummary((sumData as UserSummary) || null);
    return profile as User;
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (!isSupabaseConfigured()) {
      setUser(null);
      setSummary(null);
      setLoading(false);
      return null;
    }

    try {
      const supabase = getSupabase();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setUser(null);
        setSummary(null);
        return null;
      }

      return await loadProfileAndSummary(session.user.id);
    } catch {
      setUser(null);
      setSummary(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [loadProfileAndSummary]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    refreshUser();

    const supabase = getSupabase();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setSummary(null);
        setLoading(false);
        return;
      }
      // Defer Supabase calls outside auth callback tick
      setTimeout(() => {
        loadProfileAndSummary(session.user.id).finally(() => setLoading(false));
      }, 0);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshUser, loadProfileAndSummary]);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        await getSupabase().auth.signOut();
      } catch {
        // Ignore signOut network errors
      }
    }
    setUser(null);
    setSummary(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, summary, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
