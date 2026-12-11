import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  currentUser: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  quickSwitch: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refresh = async () => {
    try {
      const token = localStorage.getItem('pv_token');
      if (token) {
        try {
          const res = await api.getMe();
          if (res && res.user) {
            setCurrentUser(res.user);
            return;
          }
        } catch {
          localStorage.removeItem('pv_token');
        }
      }

      // If user hasn't explicitly clicked sign out in this browser session,
      // auto-authenticate as the demonstration administrator
      const isLoggedOut = sessionStorage.getItem('pv_logged_out') === 'true';
      if (!isLoggedOut) {
        try {
          const demoRes = await api.login('admin@plotview.internal', 'AdminPassword123!');
          if (demoRes && demoRes.user) {
            setCurrentUser(demoRes.user);
            return;
          }
        } catch {
          try {
            const switchRes = await api.quickSwitch('admin');
            if (switchRes && switchRes.user) {
              setCurrentUser(switchRes.user);
              return;
            }
          } catch {
            // ignore
          }
        }
      }

      setCurrentUser(null);
    } catch {
      setCurrentUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const login = async (email: string, pass: string) => {
    sessionStorage.removeItem('pv_logged_out');
    setIsLoading(true);
    try {
      const res = await api.login(email, pass);
      setCurrentUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const quickSwitch = async (targetRole: UserRole) => {
    sessionStorage.removeItem('pv_logged_out');
    setIsLoading(true);
    try {
      const res = await api.quickSwitch(targetRole);
      setCurrentUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      sessionStorage.setItem('pv_logged_out', 'true');
      await api.logout();
    } finally {
      setCurrentUser(null);
    }
  };

  // Safe default: least-privileged customer role when unauthenticated
  const role: UserRole = currentUser?.role || 'customer';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        isAuthenticated: !!currentUser,
        isLoading,
        login,
        quickSwitch,
        logout,
        refresh
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
