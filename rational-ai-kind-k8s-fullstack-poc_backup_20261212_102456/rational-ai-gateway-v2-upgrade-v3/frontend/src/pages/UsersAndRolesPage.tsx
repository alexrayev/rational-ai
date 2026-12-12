import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api';
import { useAuth, UserRole } from '../context/AuthContext';

interface Member {
  id: string;
  fullName: string;
  title: string;
  email: string;
  role: UserRole;
  status: string;
  lastActive: string;
}

const ROLES: UserRole[] = ['ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER'];

export const UsersAndRolesPage: React.FC = () => {
  const { token, user, can } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('DEVELOPER');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!token || !user) return;
    let active = true;
    setLoading(true);
    apiRequest<Member[]>('/api/users', token, user.workspaceId)
      .then((result) => {
        if (active) setMembers(result);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load workspace users.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, user?.workspaceId, refreshKey]);

  const filtered = useMemo(() => members.filter((member) => {
    const matchesText = `${member.fullName} ${member.email}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (roleFilter === 'ALL' || member.role === roleFilter);
  }), [members, roleFilter, search]);

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !user) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest<Member>('/api/users/invite', token, user.workspaceId, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, fullName: inviteName, title: inviteRole, role: inviteRole }),
      });
      setInviteEmail('');
      setInviteName('');
      setShowInvite(false);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not invite user.');
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (member: Member, role: UserRole) => {
    if (!token || !user || member.role === role) return;
    setError('');
    try {
      await apiRequest<void>(`/api/users/${member.id}/role`, token, user.workspaceId, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setMembers((current) => current.map((item) => item.id === member.id ? { ...item, role } : item));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update user role.');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Name', 'Title', 'Email', 'Role', 'Status', 'Last Active'],
      ...filtered.map((member) => [member.fullName, member.title, member.email, member.role, member.status, member.lastActive]),
    ];
    const csv = rows.map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'workspace-members.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users &amp; Roles</h1>
          <p className="text-sm text-slate-500">Workspace members loaded from the backend</p>
        </div>
        <div className="flex gap-2">
          {can('CONFIGURE') && (
            <button onClick={() => setShowInvite(true)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">
              + Invite User
            </button>
          )}
          <button onClick={exportCsv} disabled={!members.length} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
            Export CSV
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Total Members', members.length],
          ['Administrators', members.filter((member) => member.role === 'ADMIN').length],
          ['Architects & Developers', members.filter((member) => member.role === 'ARCHITECT' || member.role === 'DEVELOPER').length],
          ['Pending Invites', members.filter((member) => member.status.toUpperCase() === 'PENDING').length],
        ].map(([label, count]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-bold">{count}</div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900">All Members ({filtered.length})</h2>
          <div className="flex gap-2">
            <input type="search" placeholder="Search members..." value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
              <option value="ALL">All Roles</option>
              {ROLES.map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
        </div>
        {loading ? <p role="status" className="text-sm text-slate-500">Loading members…</p> : members.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr><th className="py-2">Name / Email</th><th className="py-2">Role</th><th className="py-2">Status</th><th className="py-2">Last Active</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3">
                      <div className="font-medium text-slate-900">{member.fullName}{member.title ? `, ${member.title}` : ''}</div>
                      <div className="text-xs text-slate-500">{member.email}</div>
                    </td>
                    <td className="py-3">
                      <select disabled={!can('CONFIGURE')} value={member.role} onChange={(event) => void changeRole(member, event.target.value as UserRole)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-60">
                        {ROLES.map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}
                      </select>
                    </td>
                    <td className="py-3">{member.status}</td>
                    <td className="py-3 text-slate-500">{member.lastActive ? new Date(member.lastActive).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-slate-500">No workspace members are available.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-bold text-slate-900">Role Permissions Overview</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500"><tr><th className="py-2">Feature Access</th>{ROLES.map((role) => <th key={role} className="py-2">{role}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              <tr><td className="py-2">Configure Project &amp; Settings</td><td>✓</td><td>—</td><td>—</td><td>—</td></tr>
              <tr><td className="py-2">Run Phases &amp; Deploy</td><td>✓</td><td>✓</td><td>✓</td><td>—</td></tr>
              <tr><td className="py-2">Edit Architecture &amp; Requirements</td><td>✓</td><td>✓</td><td>✓</td><td>—</td></tr>
              <tr><td className="py-2">View Dashboards &amp; Export</td><td>✓</td><td>✓</td><td>✓</td><td>✓</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {showInvite && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={invite} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold">Invite Workspace Member</h2>
            <input required placeholder="Full name" value={inviteName} onChange={(event) => setInviteName(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="email" placeholder="Work email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as UserRole)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {ROLES.map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInvite(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50">{saving ? 'Sending…' : 'Send Invite'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
