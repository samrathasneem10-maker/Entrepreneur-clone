'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { WriterQuotaStatus, WriterType } from '@/lib/writerQuota';

export interface UserProfile {
  id?: number;
  name: string;
  email: string;
  role: 'reader' | 'writer' | 'admin' | string;
  writerType?: WriterType;
  accountHold?: boolean;
  accountStatus?: 'active' | 'blocked';
  quota?: WriterQuotaStatus;
  avatar?: string;
  bio?: string;
  title?: string;
  writerName?: string;
  linkedinUrl?: string;
}

export type AuthMode = 'login' | 'signup';

interface AuthContextType {
  user: UserProfile | null;
  isOpen: boolean;
  mode: AuthMode;
  authBlockedNotice: string | null;
  setAuthBlockedNotice: (msg: string | null) => void;
  openLogin: () => void;
  openSignup: () => void;
  closeAuth: () => void;
  setMode: (mode: AuthMode) => void;
  loginUser: (user: UserProfile) => void;
  updateUser: (profile: Partial<UserProfile>) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [authBlockedNotice, setAuthBlockedNotice] = useState<string | null>(null);

  // Hydrate user session from localStorage and verify with /api/auth/me on mount & focus
  useEffect(() => {
    try {
      const stored = localStorage.getItem('entrepreneur_user');
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch {
      // ignore
    }

    const syncSessionWithServer = () => {
      fetch('/api/auth/me', { cache: 'no-store' })
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          return ct.includes('application/json') ? res.json() : null;
        })
        .then((data) => {
          if (data?.authenticated && data?.user) {
            setUser(data.user);
            setAuthBlockedNotice(null);
            try {
              localStorage.setItem('entrepreneur_user', JSON.stringify(data.user));
            } catch {
              // ignore
            }
          } else if (data?.blocked || data?.authenticated === false) {
            setUser(null);
            try {
              localStorage.removeItem('entrepreneur_user');
            } catch {
              // ignore
            }
            if (data?.blocked && data?.error) {
              setAuthBlockedNotice(data.error);
            }
          }
        })
        .catch(() => {});
    };

    syncSessionWithServer();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncSessionWithServer();
      }
    };

    // Listen for cross-component user updates
    const handleUserUpdated = (e: any) => {
      if (e?.detail) {
        setUser((prev) => (prev ? { ...prev, ...e.detail } : e.detail));
      }
    };
    window.addEventListener('entrepreneur_user_updated', handleUserUpdated);
    window.addEventListener('focus', syncSessionWithServer);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('entrepreneur_user_updated', handleUserUpdated);
      window.removeEventListener('focus', syncSessionWithServer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const openLogin = () => {
    setMode('login');
    setIsOpen(true);
  };

  const openSignup = () => {
    setMode('signup');
    setIsOpen(true);
  };

  const closeAuth = () => {
    setIsOpen(false);
  };

  const loginUser = (profile: UserProfile) => {
    setUser(profile);
    setIsOpen(false);
    try {
      localStorage.setItem('entrepreneur_user', JSON.stringify(profile));
    } catch {
      // ignore
    }
  };

  const updateUser = (profile: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...profile };
      try {
        localStorage.setItem('entrepreneur_user', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('entrepreneur_user_updated', { detail: profile }));
      }, 0);
    }
  };

  const logout = async () => {
    setUser(null);
    try {
      localStorage.removeItem('entrepreneur_user');
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isOpen,
        mode,
        authBlockedNotice,
        setAuthBlockedNotice,
        openLogin,
        openSignup,
        closeAuth,
        setMode,
        loginUser,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
