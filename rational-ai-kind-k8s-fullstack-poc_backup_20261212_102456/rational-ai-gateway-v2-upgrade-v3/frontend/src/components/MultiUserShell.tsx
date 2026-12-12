import React from 'react';
import { useAuth } from '../context/AuthContext';

interface ShellProps {
  activeRoute: string;
  onNavigate: (route: string) => void;
  children: React.ReactNode;
}

export const MultiUserShell: React.FC<ShellProps> = ({ activeRoute, onNavigate, children }) => {
  const { user, can, logout } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'projects', label: 'Create / Open' },
    { id: 'configuration', label: 'Configuration', restricted: !can('CONFIGURE') },
    { id: 'run-phases', label: 'Run Phases', restricted: !can('RUN_PHASES') },
    { id: 'requirements', label: 'Requirements' },
    { id: 'team', label: 'Team & Roles' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'development', label: 'Development' },
    { id: 'deployment', label: 'Deployment' },
    { id: 'schedule', label: 'Schedule' },
    { id: 'diagrams', label: 'Diagrams' },
    { id: 'export', label: 'Export' },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="w-64 bg-slate-950 text-slate-200 flex flex-col justify-between p-4">
        <div>
          <div className="mb-4">
            <div className="text-lg font-bold text-white">Rational AI</div>
            <div className="text-xs tracking-wider text-slate-400">PLATFORM GUI</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 mb-5">
            <div className="text-sm font-semibold text-white">{user?.workspaceName}</div>
            <div className="text-xs text-slate-400">Owner: {user?.fullName.split(' ')[0]}</div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                disabled={item.restricted}
                onClick={() => onNavigate(item.id)}
                className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center justify-between ${
                  activeRoute === item.id ? 'bg-slate-800 text-white font-medium' : 'text-slate-300 hover:bg-slate-900'
                } ${item.restricted ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="mt-6 pt-4 border-t border-slate-800">
            <div className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Administration
            </div>
            <button
              onClick={() => onNavigate('users-roles')}
              className={`w-full text-left px-3 py-2 rounded-md text-sm ${
                activeRoute === 'users-roles' ? 'bg-slate-800 text-white font-medium' : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              Users &amp; Roles
            </button>
            <button
              onClick={() => onNavigate('audit-log')}
              className={`w-full text-left px-3 py-2 rounded-md text-sm ${
                activeRoute === 'audit-log' ? 'bg-slate-800 text-white font-medium' : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              Audit Log
            </button>
          </div>
        </div>
        <div className="text-xs text-slate-500 text-center">v0.3.0 • Multi-User</div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <select className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium bg-white">
              <option>{user?.workspaceName ?? 'Acme Corp Enterprise'}</option>
            </select>
            <input
              type="search"
              placeholder="Search projects, users, components..."
              className="w-80 border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
              {user?.role}
            </span>
            <div className="text-right">
              <div className="text-sm font-semibold text-slate-900">{user?.fullName}</div>
              <button onClick={logout} className="text-xs text-blue-600 hover:underline">Sign out</button>
            </div>
          </div>
        </header>

        <main className="p-8 flex-1">{children}</main>
      </div>
    </div>
  );
};
