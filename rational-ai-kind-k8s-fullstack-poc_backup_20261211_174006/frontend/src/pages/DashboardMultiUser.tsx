import React from 'react';
import { ProjectData } from '../projectTypes';

interface DashboardProps {
  project: ProjectData | null;
  onOpenUsers: () => void;
  onCreateProject: () => void;
}

export const DashboardMultiUser: React.FC<DashboardProps> = ({ project, onOpenUsers, onCreateProject }) => {
  const requirements = project?.requirements?.requirements ?? [];
  const members = project?.roles?.members ?? [];
  const components = project?.architecture?.components ?? [];
  const tasks = project?.development?.tasks ?? [];
  const sprints = project?.schedule?.sprints ?? [];
  const hours = tasks.reduce((sum, task) => sum + (task.estimated_hours ?? 0), 0);

  const metrics = [
    { label: 'Requirements', value: requirements.length },
    { label: 'Team', value: members.length },
    { label: 'Components', value: components.length },
    { label: 'Tasks', value: tasks.length },
    { label: 'Sprints', value: sprints.length },
    { label: 'Dev Hours', value: hours.toLocaleString() },
  ];

  const phases = [
    { name: 'Requirements', status: project?.requirements?.status },
    { name: 'Team & Roles', status: members.length ? 'completed' : 'not_started' },
    { name: 'Architecture', status: project?.architecture?.status },
    { name: 'Development', status: project?.development?.status },
    { name: 'Deployment', status: project?.deployment?.status },
    { name: 'Schedule', status: project?.schedule?.status },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <span className="text-sm text-slate-500">{project?.name ?? 'Workspace overview'}</span>
      </div>

      {!project && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-semibold text-blue-950">No project created yet</h2>
          <p className="mt-1 text-sm text-blue-800">Create a project to persist lifecycle data and enable phase generation.</p>
          <button onClick={onCreateProject} className="mt-3 rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">Create Project</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {metrics.map((m) => (
          <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500">{m.label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{m.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {phases.map((p) => (
          <div key={p.name} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="font-semibold text-sm text-slate-900">{p.name}</div>
            <div className="text-xs text-slate-500 mt-1">{(p.status ?? 'not_started').replaceAll('_', ' ').toUpperCase()}</div>
            <div className="w-full bg-slate-100 h-2 rounded-full mt-3">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${p.status === 'completed' ? 100 : members.length && p.name === 'Team & Roles' ? 100 : 0}%` }} />
            </div>
            <div className="text-right text-xs text-slate-500 mt-1">{p.status === 'completed' || (p.name === 'Team & Roles' && members.length) ? 100 : 0}%</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-2">
          <h2 className="font-bold text-slate-900">Project Details</h2>
          <p className="text-sm text-slate-600">Name: {project?.name ?? '—'}</p>
          <p className="text-sm text-slate-600">
            Description: {project?.description || 'No description'}
          </p>
          <p className="text-sm text-slate-600">Version: {project?.version ?? '—'} · Duration: {project?.schedule?.estimated_duration_weeks ?? 0} weeks</p>
          <p className="text-sm text-slate-600">Created: {project?.created_at ? new Date(project.created_at).toLocaleDateString() : '—'}</p>
          <div className="pt-3 flex items-center justify-between">
            <span className="text-xs text-slate-500">Project team members: {members.length}</span>
            <button onClick={onOpenUsers} className="px-3 py-1.5 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50">Manage Workspace Users</button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-3">Project Summary</h2>
          <p className="text-sm text-slate-600">Requirements: {requirements.length}</p>
          <p className="text-sm text-slate-600">Architecture components: {components.length}</p>
          <p className="text-sm text-slate-600">Development tasks: {tasks.length}</p>
          <p className="text-sm text-slate-600">Estimated development hours: {hours}</p>
        </div>
      </div>
    </div>
  );
};
