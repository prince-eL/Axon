import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import type { Profile } from './types';

interface Credentials {
  username: string;
  password: string;
  passkey: string;
}

interface AuthState {
  profile: Profile | null;
  isChecking: boolean;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    api<Profile>('/auth/me')
      .then(setProfile)
      .catch((error: unknown) => {
        // 401 simply means "not signed in"; anything else is still treated as signed out, but logged.
        if (!(error instanceof ApiError && error.status === 401))
          console.error('Session check failed', error);
      })
      .finally(() => setIsChecking(false));
  }, []);

  const signIn = useCallback(async (credentials: Credentials) => {
    setProfile(await api<Profile>('/auth/login', { body: credentials }));
  }, []);

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ profile, isChecking, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** For pages that only render once signed in (guarded by RequireAuth). */
export function useProfile(): Profile {
  const { profile } = useAuth();
  if (!profile) throw new Error('useProfile used outside a signed-in route');
  return profile;
}
