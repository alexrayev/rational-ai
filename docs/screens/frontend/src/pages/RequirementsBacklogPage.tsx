import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface RequirementItem {
  id: string;
  title: string;
  tag: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  assignees: string[];
  status: 'APPROVED' | 'IN REVIEW' | 'DRAFT';
  criteriaMet: number;
  criteriaTotal: number;
  qualityScore: number;
  completeness: number;
  feasibility: number;
  testability: number;
  dependencies: string[];
  suggestions: string[];
}

const INITIAL_REQUIREMENTS: RequirementItem[] = [
  {
    id: 'REQ-01',
    title: 'Multi-tenant JWT & RBAC gateway',
    tag: 'Security',
    priority: 'HIGH',
    assignees: ['SJ', 'AC', 'ML'],
    status: 'APPROVED',
    criteriaMet: 4,
    criteriaTotal: 4,
    qualityScore: 96,
    completeness: 98,
    feasibility: 95,
    testability: 95,
    dependencies: [],
    suggestions: ['Enforce HS256/RS256 key rotation policy every 90 days.'],
  },
  {
    id: 'REQ-02',
    title: 'Pgvector semantic embedding pipeline',
    tag: 'Data',
    priority: 'HIGH',
    assignees: ['AC', 'ML', 'DK'],
    status: 'IN REVIEW',
    criteriaMet: 3,
    criteriaTotal: 5,
    qualityScore: 92,
    completeness: 94,
    feasibility: 90,
    testability: 91,
    dependencies: ['REQ-01', 'REQ-03'],
    suggestions: [
      'Ensure pgvector cosine similarity distance is indexed with HNSW for < 15ms query latency.',
      'Validate token rate limiting at embedding gateway (max 1000 req/min).',
      'Include automated fallback when OpenAI/Cohere embedding API is unreachable.',
    ],
  },
  {
    id: 'REQ-03',
    title: 'MCP server tool registration',
    tag: 'Agents',
    priority: 'MEDIUM',
    assignees: ['DK', 'AC'],
    status: 'APPROVED',
    criteriaMet: 4,
    criteriaTotal: 4,
    qualityScore: 94,
    completeness: 95,
    feasibility: 92,
    testability: 95,
    dependencies: ['REQ-01'],
    suggestions: ['Validate JSON schema version compatibility on agent handshake.'],
  },
  {
    id: 'REQ-04',
    title: 'Real-time agent telemetry streaming',
    tag: 'UI/Agent',
    priority: 'MEDIUM',
    assignees: ['SJ', 'DK'],
    status: 'IN REVIEW',
    criteriaMet: 2,
    criteriaTotal: 4,
    qualityScore: 88,
    completeness: 89,
    feasibility: 87,
    testability: 88,
    dependencies: ['REQ-03'],
    suggestions: ['Add SSE reconnect backoff for dropped browser connections.'],
  },
  {
    id: 'REQ-05',
    title: 'Audit logging & compliance persistence',
    tag: 'Security',
    priority: 'HIGH',
    assignees: ['SJ', 'ML'],
    status: 'APPROVED',
    criteriaMet: 3,
    criteriaTotal: 3,
    qualityScore: 95,
    completeness: 96,
    feasibility: 94,
    testability: 95,
    dependencies: ['REQ-01'],
    suggestions: ['Append workspace_id index on audit_logs(created_at DESC).'],
  },
  {
    id: 'REQ-06',
    title: 'Workspace switching & invite workflow',
    tag: 'UI',
    priority: 'MEDIUM',
    assignees: ['SJ', 'AC'],
    status: 'DRAFT',
    criteriaMet: 1,
    criteriaTotal: 3,
    qualityScore: 84,
    completeness: 82,
    feasibility: 88,
    testability: 82,
    dependencies: ['REQ-01'],
    suggestions: ['Expire pending workspace invites automatically after 7 days.'],
  },
  {
    id: 'REQ-07',
    title: 'Automated test harness for agent tools',
    tag: 'QA',
    priority: 'LOW',
    assignees: ['ML', 'DK'],
    status: 'DRAFT',
    criteriaMet: 0,
    criteriaTotal: 3,
    qualityScore: 81,
    completeness: 80,
    feasibility: 85,
    testability: 78,
    dependencies: ['REQ-03'],
    suggestions: ['Run Testcontainers PostgreSQL suite in CI pipeline.'],
  },
];

export const RequirementsBacklogPage: React.FC = () => {
  const { can } = useAuth();
  const [items, setItems] = useState<RequirementItem[]>(INITIAL_REQUIREMENTS);
  const [selectedId, setSelectedId] = useState<string>('REQ-02');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [appliedToast, setAppliedToast] = useState(false);

  const selected = items.find((i) => i.id === selectedId) ?? items[0];

  const filtered = items.filter((item) => {
    const matchesSearch =
      item.id.toLowerCase().includes(search.toLowerCase()) ||
      item.title.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'HIGH' && item.priority === 'HIGH') ||
      item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const applyAiRecommendations = () => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === selected.id
          ? {
              ...item,
              criteriaMet: item.criteriaTotal,
              qualityScore: Math.min(99, item.qualityScore + 5),
              status: 'APPROVED',
            }
          : item
      )
    );
    setAppliedToast(true);
    setTimeout(() => setAppliedToast(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Requirements &amp; Backlog</h1>
          <p className="text-sm text-slate-500">24 Requirements • Multi-User Collaboration</p>
        </div>
        <div className="flex items-center gap-2">
          {can('EDIT_ARCH') && (
            <button className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700">
              + Add Requirement
            </button>
          )}
          <button
            onClick={() => setStatusFilter(statusFilter === 'HIGH' ? 'ALL' : 'HIGH')}
            className="px-3 py-2 bg-white border border-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50"
          >
            {statusFilter === 'HIGH' ? 'Priority: High ✓' : 'Priority Filter'}
          </button>
          <button
            onClick={applyAiRecommendations}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
          >
            ✦ AI Refine
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Table */}
        <div className="col-span-8 bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <input
              type="text"
              placeholder="Search requirements..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-64"
            />
            <div className="flex gap-1.5 text-xs">
              {[
                { key: 'ALL', label: 'All (24)' },
                { key: 'HIGH', label: 'High (8)' },
                { key: 'IN REVIEW', label: 'In Review (5)' },
                { key: 'APPROVED', label: 'Approved (11)' },
                { key: 'DRAFT', label: 'Draft (4)' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-full font-medium ${
                    statusFilter === tab.key
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500 text-xs">
              <tr>
                <th className="py-2">Req ID</th>
                <th className="py-2">Title</th>
                <th className="py-2">Priority</th>
                <th className="py-2">Assigned To</th>
                <th className="py-2">Status</th>
                <th className="py-2">Acceptance Criteria</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((req) => {
                const pct = Math.round((req.criteriaMet / req.criteriaTotal) * 100);
                return (
                  <tr
                    key={req.id}
                    onClick={() => setSelectedId(req.id)}
                    className={`cursor-pointer transition-colors ${
                      selected.id === req.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 font-mono text-xs font-semibold text-blue-700">{req.id}</td>
                    <td className="py-3">
                      <div className="font-medium text-slate-900">{req.title}</div>
                      <span className="inline-block mt-0.5 px-2 py-0.2 bg-slate-100 text-slate-600 rounded text-xs">
                        {req.tag}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          req.priority === 'HIGH'
                            ? 'bg-red-100 text-red-700'
                            : req.priority === 'MEDIUM'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {req.priority}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex -space-x-1">
                        {req.assignees.map((initials) => (
                          <span
                            key={initials}
                            className="w-6 h-6 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white"
                          >
                            {initials}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          req.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : req.status === 'IN REVIEW'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 w-32">
                      <div className="text-xs text-slate-600 mb-1">
                        {req.criteriaMet}/{req.criteriaTotal} {req.status === 'APPROVED' ? 'Met' : 'Verified'}
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full">
                        <div
                          className={`h-1.5 rounded-full ${
                            req.status === 'APPROVED' ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right AI Refinement Assistant */}
        <div className="col-span-4 bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">✦ AI Refinement Assistant</h2>
              <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-xs font-medium">
                Active • {selected.id} Selected
              </span>
            </div>

            <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-14 h-14 rounded-full border-4 border-indigo-600 flex items-center justify-center font-bold text-indigo-700">
                {selected.qualityScore}%
              </div>
              <div>
                <div className="font-semibold text-sm text-slate-900">Requirement Quality Score</div>
                <div className="text-xs text-slate-500">High clarity, clear constraints</div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { label: 'Completeness', val: selected.completeness },
                { label: 'Feasibility', val: selected.feasibility },
                { label: 'Testability', val: selected.testability },
              ].map((metric) => (
                <div key={metric.label}>
                  <div className="flex justify-between text-slate-600 mb-1">
                    <span>{metric.label}</span>
                    <span className="font-semibold">{metric.val}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full">
                    <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${metric.val}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="font-semibold text-emerald-800">0 Conflicts Detected</div>
                <div className="text-emerald-600 mt-0.5">✓ Schema aligned</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-semibold text-slate-800">
                  {selected.dependencies.length} Dependencies
                </div>
                <div className="text-slate-500 mt-0.5">
                  {selected.dependencies.length ? selected.dependencies.join(', ') : 'None'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Suggested Acceptance Criteria Improvement
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {selected.suggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-2">
            {appliedToast && (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                ✓ AI recommendations applied to {selected.id}.
              </div>
            )}
            <button
              disabled={!can('EDIT_ARCH')}
              onClick={applyAiRecommendations}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg disabled:opacity-40"
            >
              ✦ Apply AI Recommendations
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
