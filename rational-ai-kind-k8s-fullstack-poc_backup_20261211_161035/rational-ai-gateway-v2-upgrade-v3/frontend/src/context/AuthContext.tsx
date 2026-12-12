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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('rational_token'));
  const [user, setUser] = useState<CurrentUser | null>(() => {
    const raw = localStorage.getItem('rational_user');
    return raw ? JSON.parse(raw) : {
      id: '22222222-2222-2222-2222-222222222222',
      fullName: 'Sarah Jenkins',
      email: 's.jenkins@acme.com',
      role: 'ADMIN',
      workspaceId: '11111111-1111-1111-1111-111111111111',
      workspaceName: 'Acme Corp Enterprise',
    };
  });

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
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('rational_token');
    localStorage.removeItem('rational_user');
    setToken(null);
    setUser(null);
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
