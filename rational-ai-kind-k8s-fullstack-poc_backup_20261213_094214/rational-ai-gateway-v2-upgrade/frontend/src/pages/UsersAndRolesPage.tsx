import React, { useState } from 'react';
import { useAuth, UserRole } from '../context/AuthContext';

interface Member {
  id: string;
  fullName: string;
  title: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Pending';
  lastActive: string;
}

const INITIAL_MEMBERS: Member[] = [
  { id: '1', fullName: 'Sarah Jenkins', title: 'Admin', email: 's.jenkins@acme.com', role: 'ADMIN', status: 'Active', lastActive: 'Just now' },
  { id: '2', fullName: 'Alex Chen', title: 'Lead Architect', email: 'a.chen@acme.com', role: 'ARCHITECT', status: 'Active', lastActive: '12m ago' },
  { id: '3', fullName: 'Maria Lopez', title: 'Senior Dev', email: 'm.lopez@acme.com', role: 'DEVELOPER', status: 'Active', lastActive: '1h ago' },
  { id: '4', fullName: 'David Kim', title: 'Developer', email: 'd.kim@acme.com', role: 'DEVELOPER', status: 'Active', lastActive: '3h ago' },
  { id: '5', fullName: 'Elena Rostova', title: 'Consultant', email: 'e.rostova@acme.com', role: 'VIEWER', status: 'Pending', lastActive: 'Invited 5h ago' },
];

export const UsersAndRolesPage: React.FC = () => {
  const { can } = useAuth();
  const [members, setMembers] = useState<Member[]>(INITIAL_MEMBERS);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('DEVELOPER');

  const filtered = members.filter((m) => {
    const matchesSearch =
      m.fullName.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || m.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !inviteName) return;
    setMembers((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        fullName: inviteName,
        title: inviteRole,
        email: inviteEmail,
        role: inviteRole,
        status: 'Pending',
        lastActive: 'Invited just now',
      },
    ]);
    setInviteEmail('');
    setInviteName('');
    setShowInvite(false);
  };

  const handleRoleChange = (id: string, nextRole: UserRole) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, role: nextRole } : m)));
  };

  const exportCsv = () => {
    const rows = [
      ['Name', 'Title', 'Email', 'Role', 'Status', 'Last Active'],
      ...members.map((m) => [m.fullName, m.title, m.email, m.role, m.status, m.lastActive]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'workspace-members.csv';
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users &amp; Roles</h1>
          <p className="text-sm text-slate-500">Manage workspace members, roles, and access permissions</p>
        </div>
        <div className="flex gap-2">
          {can('CONFIGURE') && (
            <button
              onClick={() => setShowInvite(true)}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
            >
              + Invite User
            </button>
          )}
          <button
            onClick={exportCsv}
            className="px-4 py-2 bg-white border border-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Members</div>
          <div className="text-2xl font-bold mt-1">{members.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Administrators</div>
          <div className="text-2xl font-bold mt-1">{members.filter((m) => m.role === 'ADMIN').length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Architects &amp; Developers</div>
          <div className="text-2xl font-bold mt-1">
            {members.filter((m) => m.role === 'ARCHITECT' || m.role === 'DEVELOPER').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Pending Invites</div>
          <div className="text-2xl font-bold mt-1">{members.filter((m) => m.status === 'Pending').length}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">All Members ({filtered.length})</h2>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search members..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="ARCHITECT">Architect</option>
              <option value="DEVELOPER">Developer</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2">Name / Email</th>
              <th className="py-2">Role</th>
              <th className="py-2">Status</th>
              <th className="py-2">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((m) => (
              <tr key={m.id}>
                <td className="py-3">
                  <div className="font-medium text-slate-900">{m.fullName}, {m.title}</div>
                  <div className="text-xs text-slate-500">{m.email}</div>
                </td>
                <td className="py-3">
                  <select
                    disabled={!can('CONFIGURE')}
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.id, e.target.value as UserRole)}
                    className="border border-slate-300 rounded px-2 py-1 text-xs font-medium bg-white"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="ARCHITECT">Architect</option>
                    <option value="DEVELOPER">Developer</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                </td>
                <td className="py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      m.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="py-3 text-slate-500">{m.lastActive}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h2 className="font-bold text-slate-900 mb-3">Role Permissions Overview</h2>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2">Feature Access</th>
              <th className="py-2">Admin</th>
              <th className="py-2">Architect</th>
              <th className="py-2">Developer</th>
              <th className="py-2">Viewer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-2">Configure Project &amp; Settings</td>
              <td>✓</td><td>—</td><td>—</td><td>—</td>
            </tr>
            <tr>
              <td className="py-2">Run Phases &amp; Deploy</td>
              <td>✓</td><td>✓</td><td>✓</td><td>—</td>
            </tr>
            <tr>
              <td className="py-2">Edit Architecture &amp; Requirements</td>
              <td>✓</td><td>✓</td><td>✓</td><td>—</td>
            </tr>
            <tr>
              <td className="py-2">View Dashboards &amp; Export</td>
              <td>✓</td><td>✓</td><td>✓</td><td>✓</td>
            </tr>
          </tbody>
        </table>
      </div>

      {showInvite && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleInvite} className="bg-white rounded-xl p-6 w-full max-w-md space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Invite Workspace Member</h3>
            <input
              required
              type="text"
              placeholder="Full Name (e.g., Elena Rostova)"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Work Email (e.g., e.rostova@acme.com)"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="ADMIN">Admin</option>
              <option value="ARCHITECT">Architect</option>
              <option value="DEVELOPER">Developer</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInvite(false)} className="px-4 py-2 text-sm border rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg">
                Send Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
