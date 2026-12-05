import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { request } from '../api/client';
import type { AuthResponse, UserInfo } from '../api/types';

interface AuthContextValue {
  user: UserInfo | null;
  loading: boolean;
  loginWithGoogle: (credential: string) => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem('academic_erp_token');
    if (!token) {
      setLoading(false);
      return;
    }
    request<UserInfo>('/api/auth/me')
      .then(setUser)
      .catch(() => {
        sessionStorage.removeItem('academic_erp_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const storeSession = useCallback((result: AuthResponse) => {
    sessionStorage.setItem('academic_erp_token', result.accessToken);
    setUser(result.user);
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const result = await request<AuthResponse>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    storeSession(result);
  }, [storeSession]);

  const loginWithPassword = useCallback(async (email: string, password: string) => {
    const result = await request<AuthResponse>('/api/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    storeSession(result);
  }, [storeSession]);

  const logout = useCallback(() => {
    sessionStorage.removeItem('academic_erp_token');
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, loginWithGoogle, loginWithPassword, logout }),
    [user, loading, loginWithGoogle, loginWithPassword, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
