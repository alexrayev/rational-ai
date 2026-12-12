import React, { useEffect, useState } from 'react';
import './styles.css';
import { apiRequest, ApiError } from './api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MultiUserShell } from './components/MultiUserShell';
import { DashboardMultiUser } from './pages/DashboardMultiUser';
import { LoginPage } from './pages/LoginPage';
import { UsersAndRolesPage } from './pages/UsersAndRolesPage';
import {
  ArchitecturePage,
  AuditLogPage,
  ConfigurationPage,
  DeploymentPage,
  DiagramsPage,
  DevelopmentPage,
  ExportPage,
  ProjectPage,
  ProjectTeamPage,
  RequirementsPage,
  RunPhasesPage,
  SchedulePage,
} from './pages/WorkspacePages';

const DEFAULT_CONFIGURATION = {
  provider: 'Managed LiteLLM',
  model: 'qwen2.5-14b',
  baseUrl: 'Managed by the gateway',
  temperature: 0.7,
  maxTokens: 4096,
};

function WorkspaceApp() {
  const { token, user, logout } = useAuth();
  const [activeRoute, setActiveRoute] = useState('dashboard');
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    if (!token || !user) return () => { active = false; };

    setLoading(true);
    setError('');
    apiRequest('/api/workspace', token, user.workspaceId)
      .then((data) => {
        if (active) setWorkspace(data);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 401) {
          logout();
          return;
        }
        setError(requestError instanceof Error ? requestError.message : 'Could not load workspace data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [token, user?.workspaceId, activeRoute, refreshKey]);

  const refreshWorkspace = async () => {
    setRefreshKey((current) => current + 1);
  };

  const project = workspace?.project ?? null;
  let page;
  switch (activeRoute) {
    case 'dashboard':
      page = <DashboardMultiUser project={project} onOpenUsers={() => setActiveRoute('users-roles')} onCreateProject={() => setActiveRoute('projects')} />;
      break;
    case 'projects':
      page = <ProjectPage project={project} onSaved={refreshWorkspace} />;
      break;
    case 'configuration':
      page = <ConfigurationPage configuration={workspace?.configuration ?? DEFAULT_CONFIGURATION} onSaved={refreshWorkspace} />;
      break;
    case 'run-phases':
      page = <RunPhasesPage project={project} onSaved={refreshWorkspace} />;
      break;
    case 'requirements':
      page = <RequirementsPage project={project} />;
      break;
    case 'team':
      page = <ProjectTeamPage project={project} />;
      break;
    case 'architecture':
      page = <ArchitecturePage project={project} />;
      break;
    case 'development':
      page = <DevelopmentPage project={project} />;
      break;
    case 'deployment':
      page = <DeploymentPage project={project} />;
      break;
    case 'schedule':
      page = <SchedulePage project={project} />;
      break;
    case 'diagrams':
      page = <DiagramsPage project={project} />;
      break;
    case 'export':
      page = <ExportPage />;
      break;
    case 'users-roles':
      page = <UsersAndRolesPage />;
      break;
    case 'audit-log':
      page = <AuditLogPage />;
      break;
    default:
      page = <DashboardMultiUser project={project} onOpenUsers={() => setActiveRoute('users-roles')} onCreateProject={() => setActiveRoute('projects')} />;
  }

  return (
    <MultiUserShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading ? <p role="status" className="rounded-lg bg-white p-6 text-sm text-slate-600">Loading workspace data…</p> : page}
    </MultiUserShell>
  );
}

function AuthenticatedApp() {
  const { user } = useAuth();
  return user ? <WorkspaceApp /> : <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
}
