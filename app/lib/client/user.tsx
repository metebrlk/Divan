'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  bio: string | null;
  is_demo: boolean;
  teams: { team_id: number; name: string; role_id: number; role: string }[];
}

interface UserContextValue {
  user: CurrentUser | null;
  refresh: () => Promise<void>;
}

const UserContext = createContext<UserContextValue>({ user: null, refresh: async () => {} });

/** Oturum kullanıcısını /api/auth/me'den bir kez çeker; tüm korumalı sayfalar buradan okur. */
export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);

  const refresh = useCallback(async () => {
    try {
      setUser(await api.get<CurrentUser>('/api/auth/me'));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <UserContext.Provider value={{ user, refresh }}>{children}</UserContext.Provider>;
}

export function useCurrentUser() {
  return useContext(UserContext);
}

export async function logout() {
  api.clearCache();
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
  window.location.href = '/login';
}
