import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

interface PhaseStep {
  number: number;
  name: string;
  status: 'Completed' | 'Active' | 'Pending';
  progress?: number;
}

const PHASES: PhaseStep[] = [
  { number: 1, name: 'Requirements', status: 'Completed' },
  { number: 2, name: 'Team & Roles', status: 'Completed' },
  { number: 3, name: 'Architecture', status: 'Active', progress: 78 },
  { number: 4, name: 'Development', status: 'Pending' },
  { number: 5, name: 'Deployment', status: 'Pending' },
  { number: 6, name: 'Validation', status: 'Pending' },
];

const INITIAL_LOGS = [
  '[15:42:01] [INFO] Orchestrator: Initializing Phase 3: Architecture Verification...',
  '[15:42:03] [INFO] Workspace: Loaded architecture schema for Acme Corp Enterprise (v2.1)',
  '[15:42:04] [AGENT: ARCHITECT_01] Inspecting 4 core service nodes: API Gateway, Orchestrator, VectorDB, PostgreSQL',
  '[15:42:08] [MCP] Querying model constraints from Model Context Protocol server...',
  '[15:42:09] [MCP] [SUCCESS] MCP schema validation completed: 0 errors, 2 warnings',
  '[15:42:12] [VERIFY] Checking node network topology dependencies...',
  '[15:42:15] [VERIFY] OK: API Gateway connected to Orchestrator via gRPC [latency 2.4ms]',
  '[15:42:18] [AGENT: ARCHITECT_01] Validating pgvector index constraints on Vector DB node...',
  '[15:42:21] [INFO] Orchestrator: Running architectural edge consistency checks (12/12 edges verified)',
  '[15:42:24] [VERIFY] OK: No cyclic dependencies detected in topology graph',
  '[15:42:28] [AGENT: ARCHITECT_01] Generating compliance report: ISO-27001 & SOC2 constraints...',
  '[15:42:32] [INFO] Agent orchestrator waiting on step 15/18 (Generating report artifacts)...',
];

export const RunPhasesPage: React.FC = () => {
  const { can } = useAuth();
  const [isRunning, setIsRunning] = useState(true);
  const [logFilter, setLogFilter] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [wrapLines, setWrapLines] = useState(false);
  const [logs, setLogs] = useState<string[]>(INITIAL_LOGS);
  const [elapsedSeconds, setElapsedSeconds] = useState(252);
  const consoleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (autoScroll && consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const formatElapsed = (total: number) => {
    const mins = String(Math.floor(total / 60)).padStart(2, '0');
    const secs = String(total % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const filteredLogs = logs.filter((line) =>
    line.toLowerCase().includes(logFilter.toLowerCase())
  );

  const downloadLog = () => {
    const blob = new Blob([logs.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'architecture-agent-03.log';
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Run Phases &amp; Live Execution</h1>
          <p className="text-sm text-slate-500">
            Monitor multi-agent execution pipeline and live status across project phases
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              {isRunning ? 'Executing Phase 3/6 (Architecture Verification)' : 'Execution Paused'}
            </span>
            <button
              disabled={!can('RUN_PHASES')}
              onClick={() => setIsRunning((prev) => !prev)}
              className="px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              {isRunning ? '❚❚ Pause Run' : '▶ Resume Run'}
            </button>
            <button
              disabled={!can('RUN_PHASES')}
              onClick={() => {
                setIsRunning(false);
                setLogs((prev) => [...prev, `[15:43:00] [WARN] Execution stopped manually by operator.`]);
              }}
              className="px-3 py-1.5 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-40"
            >
              ■ Stop Run
            </button>
          </div>
          <span className="text-xs text-slate-400">Authorized: Architect / Admin</span>
        </div>
      </div>

      {/* Phase Stepper */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="grid grid-cols-6 gap-4">
          {PHASES.map((phase) => (
            <div key={phase.number} className="text-center">
              <div
                className={`mx-auto w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 ${
                  phase.status === 'Completed'
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : phase.status === 'Active'
                    ? 'bg-blue-50 border-blue-600 text-blue-600'
                    : 'bg-slate-100 border-slate-300 text-slate-400'
                }`}
              >
                {phase.status === 'Completed' ? '✓' : phase.number}
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {phase.status === 'Active' ? `${phase.number}. ${phase.name}` : phase.name}
              </div>
              <div
                className={`text-xs ${
                  phase.status === 'Completed'
                    ? 'text-emerald-600'
                    : phase.status === 'Active'
                    ? 'text-blue-600 font-medium'
                    : 'text-slate-400'
                }`}
              >
                {phase.status === 'Active' ? `Verification — ${phase.progress}%` : phase.status}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
          Current Agent: <span className="font-mono font-semibold text-slate-700">ArchitectureAgent_03</span> • Step 14 of 18 • Elapsed: {formatElapsed(elapsedSeconds)}
        </div>
      </div>

      {/* Main Split: Dark Terminal + Telemetry Sidebar */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 bg-slate-950 text-slate-200 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-semibold tracking-wider text-slate-300">
              LIVE EXECUTION CONSOLE — ArchitectureAgent_03
            </span>
            <div className="flex items-center gap-3 text-xs">
              <input
                type="text"
                placeholder="Filter logs..."
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-slate-200 placeholder-slate-500"
              />
              <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
                Auto-scroll
              </label>
              <button
                onClick={downloadLog}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-200"
              >
                Download Log
              </button>
              <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                <input type="checkbox" checked={wrapLines} onChange={(e) => setWrapLines(e.target.checked)} />
                Wrap lines
              </label>
            </div>
          </div>

          <div
            ref={consoleRef}
            className={`p-4 font-mono text-xs space-y-1.5 h-96 overflow-y-auto ${
              wrapLines ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
            }`}
          >
            {filteredLogs.map((line, idx) => (
              <div
                key={idx}
                className={
                  line.includes('[SUCCESS]') || line.includes('OK:')
                    ? 'text-emerald-400'
                    : line.includes('[WARN]')
                    ? 'text-amber-400'
                    : line.includes('[AGENT:')
                    ? 'text-sky-400'
                    : 'text-slate-300'
                }
              >
                {line}
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm mb-3">Live Telemetry</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">CPU Usage</div>
                <div className="text-lg font-bold text-slate-900">42%</div>
                <div className="text-xs text-slate-400">16 Cores Allocated</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Memory</div>
                <div className="text-lg font-bold text-slate-900">2.8 GB / 8.0 GB</div>
                <div className="text-xs text-slate-400">35% memory pressure</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Active Agents</div>
                <div className="text-lg font-bold text-slate-900">4 / 6</div>
                <div className="text-xs text-emerald-600">ArchitectureAgent_03 running</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Execution Time</div>
                <div className="text-lg font-bold text-slate-900">{formatElapsed(elapsedSeconds)}.8</div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm mb-3">Active Team &amp; Agents</h2>
            <ul className="space-y-2 text-xs">
              <li className="flex justify-between">
                <span className="font-medium text-slate-800">Sarah Jenkins (Admin)</span>
                <span className="text-slate-400">Viewing live</span>
              </li>
              <li className="flex justify-between">
                <span className="font-medium text-slate-800">Alex Chen (Lead Architect)</span>
                <span className="text-blue-600">Interacting (MCP Session)</span>
              </li>
              <li className="flex justify-between">
                <span className="font-medium text-slate-800">ArchitectureAgent_03 (Agent)</span>
                <span className="text-emerald-600">Running verification</span>
              </li>
              <li className="flex justify-between">
                <span className="font-medium text-slate-800">SecurityAgent_01 (Agent)</span>
                <span className="text-slate-400">Waiting for trigger</span>
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm mb-3">Execution Artifacts</h2>
            <ul className="space-y-2 text-xs">
              <li className="flex justify-between">
                <span className="font-mono text-slate-700">topology_verified.json (24 KB)</span>
                <span className="text-emerald-600 font-medium">Generated</span>
              </li>
              <li className="flex justify-between">
                <span className="font-mono text-slate-700">mcp_schema_report.pdf (1.2 MB)</span>
                <span className="text-emerald-600 font-medium">Generated</span>
              </li>
              <li className="flex justify-between">
                <span className="font-mono text-slate-700">arch_compliance_audit.json</span>
                <span className="text-amber-600 font-medium">Generating...</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
