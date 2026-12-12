import React from 'react';
import { useAuth } from '../context/AuthContext';

export const DashboardMultiUser: React.FC<{ onOpenUsers: () => void }> = ({ onOpenUsers }) => {
  const { can } = useAuth();

  const metrics = [
    { label: 'Requirements', value: '24' },
    { label: 'Team', value: '8' },
    { label: 'Components', value: '12' },
    { label: 'Tasks', value: '68' },
    { label: 'Sprints', value: '6' },
    { label: 'Dev Hours', value: '1,420' },
  ];

  const phases = [
    { name: 'Requirements', status: 'COMPLETED', pct: 100 },
    { name: 'Team & Roles', status: 'COMPLETED', pct: 100 },
    { name: 'Architecture', status: 'REVIEW', pct: 75 },
    { name: 'Development', status: 'IN PROGRESS', pct: 40 },
    { name: 'Deployment', status: 'NOT STARTED', pct: 0 },
    { name: 'Schedule', status: 'NOT STARTED', pct: 0 },
  ];

  const activity = [
    'Alex Chen updated Architecture to 75% — 12m ago',
    'Maria Lopez completed Requirements phase — 1h ago',
    'David Kim added 4 new Development tasks — 3h ago',
    'Sarah Jenkins invited Elena Rostova — 5h ago',
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <span className="text-sm text-slate-500">Enterprise AI Platform — Project Overview</span>
        <span className="ml-2 px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-100 text-emerald-700">
          Live • 4 Collaborators Online
        </span>
      </div>

      <div className="grid grid-cols-6 gap-4">
        {metrics.map((m) => (
          <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500">{m.label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{m.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-6 gap-4">
        {phases.map((p) => (
          <div key={p.name} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="font-semibold text-sm text-slate-900">{p.name}</div>
            <div className="text-xs text-slate-500 mt-1">{p.status}</div>
            <div className="w-full bg-slate-100 h-2 rounded-full mt-3">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${p.pct}%` }} />
            </div>
            <div className="text-right text-xs text-slate-500 mt-1">{p.pct}%</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-2">
          <h2 className="font-bold text-slate-900">Project Details</h2>
          <p className="text-sm text-slate-600">Name: Enterprise AI Platform</p>
          <p className="text-sm text-slate-600">
            Description: End-to-end rational agent orchestrator for enterprise multi-agent deployment
          </p>
          <p className="text-sm text-slate-600">Version: 0.3.0 • Duration: 12 weeks</p>
          <p className="text-sm text-slate-600">Owner: Sarah Jenkins (Admin)</p>
          <div className="pt-3 flex items-center justify-between">
            <span className="text-xs text-slate-500">Active Collaborators: SJ, AC, ML, DB +4</span>
            {can('CONFIGURE') && (
              <button
                onClick={onOpenUsers}
                className="px-3 py-1.5 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                + Invite Member
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-3">Recent Team Activity</h2>
          <ul className="space-y-2 text-sm text-slate-700">
            {activity.map((item, idx) => (
              <li key={idx}>• {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
