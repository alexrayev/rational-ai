import React, { useState } from 'react';
import './styles.css';
import { AuthProvider } from './context/AuthContext';
import { MultiUserShell } from './components/MultiUserShell';
import { DashboardMultiUser } from './pages/DashboardMultiUser';
import { UsersAndRolesPage } from './pages/UsersAndRolesPage';

function MultiUserApp() {
  const [activeRoute, setActiveRoute] = useState('dashboard');

  let page;
  switch (activeRoute) {
    case 'dashboard':
      page = <DashboardMultiUser onOpenUsers={() => setActiveRoute('users-roles')} />;
      break;
    case 'team':
    case 'users-roles':
      page = <UsersAndRolesPage />;
      break;
    default:
      page = (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="text-xl font-bold text-slate-900">
            {activeRoute.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}
          </h1>
          <p className="mt-2 text-sm text-slate-500">This workspace section is not part of this upgrade.</p>
        </div>
      );
  }

  return (
    <MultiUserShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {page}
    </MultiUserShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MultiUserApp />
    </AuthProvider>
  );
}
