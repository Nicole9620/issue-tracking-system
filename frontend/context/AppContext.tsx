'use client';
// App-wide state: login token, current user, user list and dashboard filters
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';
import type { AuthResponse, Filters, User } from '@/lib/types';

interface AppState {
  ready: boolean;                       // localStorage has been read (client only)
  token: string | null;
  me: User | null;
  setMe: (u: User | null) => void;
  users: User[];
  refreshUsers: () => Promise<void>;
  filters: Filters;
  setFilters: (f: Filters | ((prev: Filters) => Filters)) => void;
  signIn: (data: AuthResponse) => void;
  signOut: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [filters, setFilters] = useState<Filters>({ q: '', status: '', mine: false });

  // Restore a saved login on first load
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('token'); } catch { /* storage unavailable */ }
    if (saved) { setAuthToken(saved); setToken(saved); }
    setReady(true);
  }, []);

  const signIn = useCallback((data: AuthResponse) => {
    try { localStorage.setItem('token', data.token); } catch { /* ignore */ }
    setAuthToken(data.token);
    setToken(data.token);
    setMe(data.user);
    location.hash = '#/';
  }, []);

  const signOut = useCallback(() => {
    try { localStorage.removeItem('token'); } catch { /* ignore */ }
    setAuthToken(null);
    setToken(null);
    setMe(null);
    location.hash = '#/login';
  }, []);

  // A 401 from any request (expired token) logs the user out
  useEffect(() => { setUnauthorizedHandler(signOut); }, [signOut]);

  const refreshUsers = useCallback(async () => { setUsers(await api<User[]>('GET', '/users')); }, []);

  const value = useMemo(
    () => ({ ready, token, me, setMe, users, refreshUsers, filters, setFilters, signIn, signOut }),
    [ready, token, me, users, refreshUsers, filters, signIn, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppProvider>');
  return v;
}
