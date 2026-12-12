import React, { useState } from 'react';

interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  role: 'ADMIN' | 'ARCHITECT' | 'DEVELOPER' | 'VIEWER';
  event: string;
  target: string;
  ipAddress: string;
}

const AUDIT_ENTRIES: AuditEntry[] = [
  { id: '1', timestamp: '2026-12-11 15:42:32', user: 'Sarah Jenkins', role: 'ADMIN', event: 'Invited Elena Rostova (VIEWER)', target: 'Users & Roles', ipAddress: '10.240.12.18' },
  { id: '2', timestamp: '2026-12-11 15:30:14', user: 'Alex Chen', role: 'ARCHITECT', event: 'Updated Architecture Node', target: 'Topology Diagram', ipAddress: '10.240.12.44' },
  { id: '3', timestamp: '2026-12-11 14:45:02', user: 'Maria Lopez', role: 'DEVELOPER', event: 'Merged Requirements Backlog', target: 'Requirements', ipAddress: '10.240.14.91' },
  { id: '4', timestamp: '2026-12-11 13:12:09', user: 'David Kim', role: 'DEVELOPER', event: 'Executed Run Phase 2', target: 'Live Runner', ipAddress: '10.240.15.07' },
  { id: '5', timestamp: '2026-12-11 11:05:48', user: 'Sarah Jenkins', role: 'ADMIN', event: 'Updated Workspace RBAC Policy', target: 'Configuration', ipAddress: '10.240.12.18' },
];

export const AuditLogPage: React.FC = () => {
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const filtered = AUDIT_ENTRIES.filter((entry) => {
    const matchesRole = roleFilter === 'ALL' || entry.role === roleFilter;
    const matchesSearch =
      entry.user.toLowerCase().includes(search.toLowerCase()) ||
      entry.event.toLowerCase().includes(search.toLowerCase()) ||
      entry.target.toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const exportCsv = () => {
    const rows = [
      ['Timestamp', 'User', 'Role', 'Event / Action', 'Target', 'IP Address'],
      ...filtered.map((e) => [e.timestamp, e.user, e.role, e.event, e.target, e.ipAddress]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rational-ai-audit-log.csv';
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Log &amp; Governance</h1>
          <p className="text-sm text-slate-500">Immutable compliance trail for workspace actions</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Filter events or users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Actions / Roles</option>
            <option value="ADMIN">Admin</option>
            <option value="ARCHITECT">Architect</option>
            <option value="DEVELOPER">Developer</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button
            onClick={exportCsv}
            className="px-4 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500 text-xs">
            <tr>
              <th className="py-2.5">Timestamp</th>
              <th className="py-2.5">User</th>
              <th className="py-2.5">Role</th>
              <th className="py-2.5">Event / Action</th>
              <th className="py-2.5">Target</th>
              <th className="py-2.5">IP Address / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((entry) => (
              <tr key={entry.id} className="hover:bg-slate-50">
                <td className="py-3 font-mono text-xs text-slate-600">{entry.timestamp}</td>
                <td className="py-3 font-medium text-slate-900">{entry.user}</td>
                <td className="py-3">
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700">
                    {entry.role}
                  </span>
                </td>
                <td className="py-3 text-slate-800">{entry.event}</td>
                <td className="py-3 text-slate-600">{entry.target}</td>
                <td className="py-3 font-mono text-xs text-slate-500">{entry.ipAddress}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
