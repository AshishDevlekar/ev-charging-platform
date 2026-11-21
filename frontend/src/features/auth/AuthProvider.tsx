import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API_URL, api, refreshAccessToken, tokenStore } from '../../lib/api';
import type { AuthResponse, User } from '../../types';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // on page load: if the cookie is still valid we get a fresh access token without a login
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!tokenStore.get() && !(await refreshAccessToken())) return;
        const me = await api<User>('/auth/me');
        if (!cancelled) setUser(me);
      } catch {
        tokenStore.clear();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // the api helper announces a failed refresh, so the UI logs out
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('ev:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ev:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    tokenStore.set(res.accessToken);
    setUser(res.user);
  }, []);

  const register = useCallback(async (email: string, password: string, fullName: string) => {
    const res = await api<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { email, password, fullName },
      auth: false,
    });
    tokenStore.set(res.accessToken);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    // tell the server to revoke the refresh token and clear the cookie
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(
      () => undefined,
    );
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}