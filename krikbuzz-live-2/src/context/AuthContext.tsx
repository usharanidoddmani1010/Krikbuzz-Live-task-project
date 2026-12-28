import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UserDTO } from '../../shared/types.ts';
import { apiRequest, setApiToken } from '../lib/api.ts';

interface AuthContextValue {
  user: UserDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserDTO>;
  signup: (name: string, email: string, password: string) => Promise<UserDTO>;
  setupAdmin: (name: string, email: string, password: string) => Promise<UserDTO>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateName: (name: string) => Promise<UserDTO>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserDTO }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ user: UserDTO; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setApiToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ user: UserDTO; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setApiToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const setupAdmin = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ user: UserDTO; token: string }>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setApiToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setApiToken(null);
    setUser(null);
  }, []);

  const updateName = useCallback(async (name: string) => {
    const res = await apiRequest<{ user: UserDTO }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, setupAdmin, logout, refreshUser, updateName }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
