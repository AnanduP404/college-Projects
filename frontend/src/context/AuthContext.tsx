'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '@/lib/api';
import { User, UserSummary } from '@/types';

interface AuthContextValue {
  user: User | null;
  summary: UserSummary | null;
  loading: boolean;
  setSession: (token: string, user: User) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  summary: null,
  loading: true,
  setSession: async () => {},
  refreshUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setSummary(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiFetch<{ user: User; summary: UserSummary }>('/api/auth/me');
      setUser(data.user);
      setSummary(data.summary);
    } catch {
      setStoredToken(null);
      setUser(null);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(
    async (token: string, loggedUser: User) => {
      setStoredToken(token);
      setUser(loggedUser);
      await refreshUser();
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setStoredToken(null);
    setUser(null);
    setSummary(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, summary, loading, setSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
