import React, { createContext, useContext, useState } from 'react';

export type UserRole = 'ADMIN' | 'ARCHITECT' | 'DEVELOPER' | 'VIEWER';

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  workspaceId: string;
  workspaceName: string;
}

interface AuthContextValue {
  user: CurrentUser | null;
  token: string | null;
  can: (permission: 'CONFIGURE' | 'RUN_PHASES' | 'EDIT_ARCH' | 'VIEW_ONLY') => boolean;
  login: (token: string, user: CurrentUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function loadSession(): { token: string | null; user: CurrentUser | null } {
  const token = localStorage.getItem('rational_token');
  const rawUser = localStorage.getItem('rational_user');
  if (!token || !rawUser) {
    localStorage.removeItem('rational_token');
    localStorage.removeItem('rational_user');
    return { token: null, user: null };
  }

  try {
    const user = JSON.parse(rawUser) as CurrentUser;
    if (!user.id || !user.workspaceId || !user.role || !user.fullName) throw new Error('Invalid stored user');
    return { token, user };
  } catch {
    localStorage.removeItem('rational_token');
    localStorage.removeItem('rational_user');
    return { token: null, user: null };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState(loadSession);
  const { token, user } = session;

  const can = (permission: 'CONFIGURE' | 'RUN_PHASES' | 'EDIT_ARCH' | 'VIEW_ONLY'): boolean => {
    if (!user) return false;
    const matrix: Record<UserRole, string[]> = {
      ADMIN: ['CONFIGURE', 'RUN_PHASES', 'EDIT_ARCH', 'VIEW_ONLY'],
      ARCHITECT: ['RUN_PHASES', 'EDIT_ARCH', 'VIEW_ONLY'],
      DEVELOPER: ['RUN_PHASES', 'EDIT_ARCH', 'VIEW_ONLY'],
      VIEWER: ['VIEW_ONLY'],
    };
    return matrix[user.role].includes(permission);
  };

  const login = (newToken: string, newUser: CurrentUser) => {
    localStorage.setItem('rational_token', newToken);
    localStorage.setItem('rational_user', JSON.stringify(newUser));
    setSession({ token: newToken, user: newUser });
  };

  const logout = () => {
    localStorage.removeItem('rational_token');
    localStorage.removeItem('rational_user');
    setSession({ token: null, user: null });
  };

  return (
    <AuthContext.Provider value={{ user, token, can, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
