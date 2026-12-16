import React, { useEffect, useState } from 'react';
import { apiRequest, downloadFile } from '../api';
import { useAuth } from '../context/AuthContext';
import { ArchitectureComponent, ProjectData, ProjectRequirement, ProjectTask, WorkspaceConfiguration } from '../projectTypes';
import { MermaidView } from '../components/MermaidView';

interface ProjectPageProps {
  project: ProjectData | null;
  onSaved: () => Promise<void>;
}

interface WorkspacePageProps {
  project: ProjectData | null;
}

const PHASES = ['requirements', 'roles', 'architecture', 'development', 'deployment', 'schedule'];
const PHASE_LABELS: Record<string, string> = {
  requirements: 'Requirements',
  roles: 'Team & Roles',
  architecture: 'Architecture',
  development: 'Development',
  deployment: 'Deployment',
  schedule: 'Schedule',
};

function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
    </header>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 font-bold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

type DisplayRecord = Record<string, unknown>;

function isDisplayRecord(value: unknown): value is DisplayRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDisplayRecordEntry(entry: [string, unknown]): entry is [string, DisplayRecord] {
  return isDisplayRecord(entry[1]);
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseStructuredValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

function displayRecords(value: unknown): DisplayRecord[] {
  const parsed = parseStructuredValue(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.map(parseStructuredValue).filter(isDisplayRecord);
}

function RecordValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return <span className="text-slate-400">—</span>;
  if (typeof value === 'string') {
    const parsed = parseStructuredValue(value);
    if (parsed !== value) return <RecordValue value={parsed} />;
    return <span>{value}</span>;
  }
  if (typeof value === 'boolean') return <span>{value ? 'Yes' : 'No'}</span>;
  if (typeof value === 'number') return <span>{String(value)}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-slate-400">—</span>;
    if (value.every(isDisplayRecord)) return <RecordCards records={value} />;
    return (
      <ul className="list-inside list-disc space-y-1">
        {value.map((item, index) => (
          <li key={index}><RecordValue value={item} /></li>
        ))}
      </ul>
    );
  }
  if (isDisplayRecord(value)) {
    return (
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {Object.entries(value).map(([key, item]) => (
          <div key={key} className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatLabel(key)}</dt>
            <dd className="mt-0.5 break-words text-sm text-slate-700"><RecordValue value={item} /></dd>
          </div>
        ))}
      </dl>
    );
  }
  return <span>{String(value)}</span>;
}

function RecordCards({ records }: { records: DisplayRecord[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {records.map((record, index) => {
        const headingKey = ['title', 'name', 'milestone', 'sprint', 'use_case', 'id'].find((key) => record[key] !== undefined);
        const heading = headingKey ? record[headingKey] : `Item ${index + 1}`;
        return (
          <article key={`${String(record.id ?? 'item')}-${index}`} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-3 font-semibold text-slate-900">{String(heading)}</h3>
            <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              {Object.entries(record).filter(([key]) => key !== headingKey).map(([key, value]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatLabel(key)}</dt>
                  <dd className="mt-1 break-words text-sm text-slate-700"><RecordValue value={value} /></dd>
                </div>
              ))}
            </dl>
          </article>
        );
      })}
    </div>
  );
}

function RaciMatrix({ matrix: value }: { matrix: unknown }) {
  const matrix = parseStructuredValue(value);
  if (!isDisplayRecord(matrix)) return <EmptyState>No RACI assignments have been generated yet.</EmptyState>;
  const assignments = Object.entries(matrix).filter(isDisplayRecordEntry);
  const roles = [...new Set(assignments.flatMap(([, row]) => Object.keys(row)))];
  if (!assignments.length || !roles.length) return <EmptyState>No RACI assignments have been generated yet.</EmptyState>;

  return (
    <DataTable
      headers={['Activity', ...roles.map(formatLabel)]}
      rows={assignments.map(([activity, row]) => [
        formatLabel(activity),
        ...roles.map((role) => typeof row[role] === 'string' ? row[role] : '—'),
      ])}
    />
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">{children}</p>;
}

function ErrorState({ message }: { message: string }) {
  return <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{message}</p>;
}

function DataTable({ headers, rows }: { headers: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
          <tr>{headers.map((header) => <th key={header} className="px-3 py-2">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-3 align-top">{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const ProjectPage: React.FC<ProjectPageProps> = ({ project, onSaved }) => {
  const { token, user, can } = useAuth();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(project?.name ?? '');
    setDescription(project?.description ?? '');
  }, [project]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !user) return;
    setBusy(true);
    setError('');
    setSaved('');
    try {
      if (project) {
        await apiRequest<ProjectData>('/api/workspace/project', token, user.workspaceId, {
          method: 'PUT',
          body: JSON.stringify({ ...project, name, description }),
        });
      } else {
        await apiRequest<ProjectData>('/api/workspace/project', token, user.workspaceId, {
          method: 'POST',
          body: JSON.stringify({ name, description }),
        });
      }
      setSaved('Project saved to the workspace database.');
      await onSaved();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Create / Open Project" subtitle="Create the workspace project or update its details." />
      {error && <ErrorState message={error} />}
      {saved && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{saved}</p>}
      <Card title={project ? 'Current Project' : 'Create a Project'}>
        {!project && !can('CONFIGURE') && <ErrorState message="An administrator must create the initial workspace project." />}
        {project && (
          <p className="mb-4 text-sm text-slate-500">
            Created {project.created_at ? new Date(project.created_at).toLocaleString() : '—'} · Version {project.version ?? '0.1.0'}
          </p>
        )}
        <form onSubmit={save} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Project name
            <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <button disabled={busy || !token || (!project && !can('CONFIGURE'))} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : project ? 'Save Project' : 'Create Project'}
          </button>
        </form>
      </Card>
    </div>
  );
};

export const ConfigurationPage: React.FC<{ configuration: WorkspaceConfiguration; onSaved: () => Promise<void> }> = ({ configuration, onSaved }) => {
  const { token, user } = useAuth();
  const [temperature, setTemperature] = useState(configuration.temperature);
  const [maxTokens, setMaxTokens] = useState(configuration.maxTokens);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTemperature(configuration.temperature);
    setMaxTokens(configuration.maxTokens);
  }, [configuration]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !user) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest<WorkspaceConfiguration>('/api/workspace/configuration', token, user.workspaceId, {
        method: 'PUT',
        body: JSON.stringify({ temperature, maxTokens }),
      });
      setMessage('Configuration saved to the workspace database.');
      await onSaved();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save configuration.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Configuration" subtitle="Configure the AI settings used by lifecycle phase generation." />
      {error && <ErrorState message={error} />}
      {message && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      <Card title="Managed AI Provider">
        <p className="mb-4 text-sm text-slate-600">
          Provider, model, API credentials, and endpoint are managed by the gateway. Credentials are not stored in workspace settings.
        </p>
        <dl className="mb-5 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-xs uppercase text-slate-500">Provider</dt><dd className="font-medium">{configuration.provider}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">Model</dt><dd className="font-medium">{configuration.model}</dd></div>
        </dl>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Temperature (0–2)
            <input type="number" min="0" max="2" step="0.1" value={temperature} onChange={(event) => setTemperature(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Maximum tokens (256–32768)
            <input type="number" min="256" max="32768" step="256" value={maxTokens} onChange={(event) => setMaxTokens(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <div className="sm:col-span-2">
            <button disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? 'Saving…' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export const RunPhasesPage: React.FC<ProjectPageProps> = ({ project, onSaved }) => {
  const { token, user } = useAuth();
  const [description, setDescription] = useState('');
  const [stakeholderNotes, setStakeholderNotes] = useState('');
  const [running, setRunning] = useState('');
  const [error, setError] = useState('');
  const [log, setLog] = useState('');

  const run = async (phase: string) => {
    if (!token || !user || !project) return;
    setRunning(phase);
    setError('');
    setLog(`Submitting ${phase === 'run-all' ? 'all lifecycle phases' : PHASE_LABELS[phase]} to the AI gateway...`);
    try {
      const path = phase === 'run-all' ? '/api/workspace/phases/run-all' : `/api/workspace/phases/${phase}`;
      await apiRequest<ProjectData>(path, token, user.workspaceId, {
        method: 'POST',
        body: JSON.stringify({ description, stakeholderNotes }),
      });
      const completedPhase = phase === 'run-all' ? 'All lifecycle phases' : PHASE_LABELS[phase];
      setLog(`${completedPhase} completed and saved successfully.`);
      await onSaved();
    } catch (requestError) {
      const detail = requestError instanceof Error ? requestError.message : 'Phase generation failed.';
      setError(detail);
      setLog(`Run failed: ${detail}`);
    } finally {
      setRunning('');
    }
  };

  return (
    <div>
      <PageHeader title="Run Phases" subtitle="Generate and persist lifecycle artifacts through the AI gateway." />
      {!project && <ErrorState message="Create a project before running lifecycle phases." />}
      {error && <ErrorState message={error} />}
      <Card title="Run an Individual Phase">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PHASES.map((phase) => (
            <button key={phase} disabled={!project || Boolean(running)} onClick={() => void run(phase)} className="rounded-lg bg-blue-700 px-4 py-3 text-left font-semibold text-white hover:bg-blue-800 disabled:opacity-50">
              {running === phase ? `Running ${PHASE_LABELS[phase]}…` : PHASE_LABELS[phase]}
            </button>
          ))}
        </div>
      </Card>
      <Card title="Run Full Lifecycle">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Additional context
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Stakeholder notes
            <textarea value={stakeholderNotes} onChange={(event) => setStakeholderNotes(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
        </div>
        <button disabled={!project || Boolean(running)} onClick={() => void run('run-all')} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">
          {running === 'run-all' ? 'Running lifecycle…' : 'Run All Phases'}
        </button>
      </Card>
      <Card title="Execution Log">
        <div role="status" className="min-h-24 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">{log || 'Ready. Select a phase to run it through the backend.'}</div>
      </Card>
    </div>
  );
};

export const RequirementsPage: React.FC<WorkspacePageProps> = ({ project }) => {
  const requirements = project?.requirements?.requirements ?? [];
  const useCases = displayRecords(project?.requirements?.use_cases ?? []);
  return (
    <div>
      <PageHeader title="Requirements" subtitle={project?.requirements?.ai_summary || 'Project requirements and use cases from the saved workspace project.'} />
      <Card title={`Requirements (${requirements.length})`}>
        {requirements.length ? (
          <DataTable headers={['ID', 'Title', 'Description', 'Type', 'Priority', 'Status']} rows={requirements.map((item: ProjectRequirement) => [
            item.id ?? '—', item.title ?? '—', item.description ?? '—', item.type ?? '—', item.priority ?? '—', item.status ?? '—',
          ])} />
        ) : <EmptyState>Run the Requirements phase to generate requirements for this project.</EmptyState>}
      </Card>
      <Card title={`Use Cases (${useCases.length})`}>
        {useCases.length ? <RecordCards records={useCases} /> : <EmptyState>No use cases have been generated yet.</EmptyState>}
      </Card>
    </div>
  );
};

export const ProjectTeamPage: React.FC<WorkspacePageProps> = ({ project }) => {
  const members = project?.roles?.members ?? [];
  const raci = project?.roles?.raci_matrix ?? {};
  return (
    <div>
      <PageHeader title="Team & Roles" subtitle={project?.roles?.ai_recommendations || 'Project delivery roles and RACI responsibilities.'} />
      <Card title={`Project Team (${members.length})`}>
        {members.length ? (
          <DataTable headers={['Name', 'Role', 'Skills', 'Availability']} rows={members.map((member) => [
            member.name ?? member.id ?? '—',
            (member.role ?? '—').replaceAll('_', ' '),
            (member.skills ?? []).join(', ') || '—',
            `${Math.round((member.availability ?? 1) * 100)}%`,
          ])} />
        ) : <EmptyState>Run the Team & Roles phase to generate project roles.</EmptyState>}
      </Card>
      <Card title="RACI Matrix">
        <RaciMatrix matrix={raci} />
      </Card>
    </div>
  );
};

export const ArchitecturePage: React.FC<WorkspacePageProps> = ({ project }) => {
  const architecture = project?.architecture;
  const components: ArchitectureComponent[] = architecture?.components ?? [];
  const decisions = displayRecords(architecture?.decisions ?? []);
  const techStack = architecture?.tech_stack ?? {};
  return (
    <div>
      <PageHeader title="Architecture" subtitle={architecture?.ai_analysis || 'System components, technology choices, and architecture decisions.'} />
      <Card title="Technology Stack">
        {Object.keys(techStack).length ? <DataTable headers={['Area', 'Technology']} rows={Object.entries(techStack).map(([area, technology]) => [area, technology])} /> : <EmptyState>No technology stack has been generated.</EmptyState>}
      </Card>
      <Card title={`Components (${components.length})`}>
        {components.length ? (
          <DataTable headers={['Name', 'Type', 'Technology', 'Dependencies', 'Description']} rows={components.map((component) => [
            component.name ?? component.id ?? '—', component.type ?? '—', component.technology ?? '—',
            (component.dependencies ?? []).join(', ') || '—', component.description ?? '—',
          ])} />
        ) : <EmptyState>Run the Architecture phase to generate components.</EmptyState>}
      </Card>
      <Card title={`Architecture Decisions (${decisions.length})`}>
        {decisions.length ? <RecordCards records={decisions} /> : <EmptyState>No architecture decisions have been generated.</EmptyState>}
      </Card>
    </div>
  );
};

export const DevelopmentPage: React.FC<WorkspacePageProps> = ({ project }) => {
  const development = project?.development;
  const tasks: ProjectTask[] = development?.tasks ?? [];
  const hours = tasks.reduce((total, task) => total + (task.estimated_hours ?? 0), 0);
  return (
    <div>
      <PageHeader title="Development" subtitle={development?.ai_suggestions || 'Implementation tasks, coding standards, and engineering progress.'} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card title="Tasks"><p className="text-2xl font-bold">{tasks.length}</p></Card>
        <Card title="Estimated Hours"><p className="text-2xl font-bold">{hours}</p></Card>
        <Card title="Coding Standards"><p className="text-sm">{development?.coding_standards || 'Not defined'}</p></Card>
      </div>
      <Card title="Task Backlog">
        {tasks.length ? (
          <DataTable headers={['ID', 'Task', 'Priority', 'Status', 'Component', 'Hours']} rows={tasks.map((task: ProjectTask) => [
            task.id ?? '—', task.title ?? '—', task.priority ?? '—', task.status ?? '—', task.component ?? '—', task.estimated_hours ?? 0,
          ])} />
        ) : <EmptyState>Run the Development phase to generate the task backlog.</EmptyState>}
      </Card>
      <Card title="Branching Strategy"><p className="whitespace-pre-wrap text-sm text-slate-600">{development?.branching_strategy || 'Not defined'}</p></Card>
    </div>
  );
};

export const DeploymentPage: React.FC<WorkspacePageProps> = ({ project }) => {
  const deployment = project?.deployment;
  const environments = displayRecords(deployment?.environments ?? []);
  const pipeline = displayRecords(deployment?.pipeline_steps ?? []);
  return (
    <div>
      <PageHeader title="Deployment" subtitle={deployment?.ai_suggestions || 'Target environments, delivery pipeline, and operational monitoring.'} />
      <Card title={`Environments (${environments.length})`}>
        {environments.length ? <RecordCards records={environments} /> : <EmptyState>Run the Deployment phase to define environments.</EmptyState>}
      </Card>
      <Card title={`CI/CD Pipeline (${pipeline.length} steps)`}>
        {pipeline.length ? (
          <ol className="space-y-3">
            {pipeline.map((step, index) => (
              <li key={String(step.id ?? index)} className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-800">{index + 1}</span>
                <div className="min-w-0 flex-1"><RecordCards records={[step]} /></div>
              </li>
            ))}
          </ol>
        ) : <EmptyState>No pipeline steps have been generated.</EmptyState>}
      </Card>
      <Card title="Infrastructure as Code"><pre className="overflow-auto whitespace-pre-wrap text-sm">{deployment?.infrastructure_as_code || 'Not generated'}</pre></Card>
      <Card title="Monitoring">
        {Object.keys(deployment?.monitoring ?? {}).length ? <DataTable headers={['Service', 'Configuration']} rows={Object.entries(deployment?.monitoring ?? {})} /> : <EmptyState>No monitoring configuration has been generated.</EmptyState>}
      </Card>
    </div>
  );
};

export const SchedulePage: React.FC<WorkspacePageProps> = ({ project }) => {
  const schedule = project?.schedule;
  const milestones = displayRecords(schedule?.milestones ?? []);
  const sprints = displayRecords(schedule?.sprints ?? []);
  return (
    <div>
      <PageHeader title="Schedule" subtitle={schedule?.ai_schedule || 'Project duration, milestones, and sprint plan.'} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card title="Duration"><p className="text-2xl font-bold">{schedule?.estimated_duration_weeks ?? 0} weeks</p></Card>
        <Card title="Milestones"><p className="text-2xl font-bold">{milestones.length}</p></Card>
        <Card title="Sprints"><p className="text-2xl font-bold">{sprints.length}</p></Card>
      </div>
      <Card title="Milestones">
        {milestones.length ? <RecordCards records={milestones} /> : <EmptyState>Run the Schedule phase to generate milestones.</EmptyState>}
      </Card>
      <Card title="Sprint Plan">
        {sprints.length ? <RecordCards records={sprints} /> : <EmptyState>No sprints have been generated.</EmptyState>}
      </Card>
    </div>
  );
};

export const DiagramsPage: React.FC<WorkspacePageProps> = ({ project }) => {
  const diagrams = project?.architecture?.diagrams ?? [];
  return (
    <div>
      <PageHeader title="Diagrams" subtitle="Mermaid diagrams generated by the Architecture phase." />
      {diagrams.length ? diagrams.map((diagram, index) => (
        <Card key={diagram.id ?? index} title={diagram.title ?? diagram.id ?? `Diagram ${index + 1}`}>
          <p className="mb-3 text-sm text-slate-500">{diagram.description ?? diagram.type ?? ''}</p>
          <MermaidView id={diagram.id ?? `diagram-${index}`} code={diagram.mermaid_code ?? ''} />
        </Card>
      )) : <EmptyState>Run the Architecture phase to generate diagrams.</EmptyState>}
    </div>
  );
};

export const ExportPage: React.FC = () => {
  const { token, user } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const exportProject = async (format: string) => {
    if (!token || !user) return;
    setError('');
    setBusy(format);
    try {
      await downloadFile(`/api/workspace/export/${format}`, token, user.workspaceId);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Export failed.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <PageHeader title="Export" subtitle="Generate downloadable project reports and architecture diagrams from saved backend data." />
      {error && <ErrorState message={error} />}
      <Card title="Export Actions">
        <div className="flex flex-wrap gap-3">
          {[
            ['markdown', 'Markdown Report'],
            ['html', 'HTML Report'],
            ['diagrams', 'Mermaid Diagrams'],
          ].map(([format, label]) => (
            <button key={format} disabled={Boolean(busy)} onClick={() => void exportProject(format)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {busy === format ? 'Preparing…' : label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

interface AuditEntry {
  id: string;
  action_summary: string;
  entity_type: string;
  created_at: string;
}

export const AuditLogPage: React.FC = () => {
  const { token, user } = useAuth();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token || !user) return;
    apiRequest<AuditEntry[]>('/api/audit', token, user.workspaceId)
      .then(setEntries)
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Could not load audit log.'));
  }, [token, user]);

  return (
    <div>
      <PageHeader title="Audit Log" subtitle="Recent workspace activity recorded by backend operations." />
      {error && <ErrorState message={error} />}
      <Card title={`Recent Activity (${entries.length})`}>
        {entries.length ? (
          <DataTable headers={['Time', 'Action', 'Type']} rows={entries.map((entry) => [
            new Date(entry.created_at).toLocaleString(), entry.action_summary, entry.entity_type,
          ])} />
        ) : !error ? <EmptyState>No workspace activity has been recorded yet.</EmptyState> : null}
      </Card>
    </div>
  );
};
