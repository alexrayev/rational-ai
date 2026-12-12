import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface ArchNode {
  id: string;
  label: string;
  layer: 'Edge' | 'Core' | 'Agent' | 'Data';
  protocol: string;
  owner: string;
  status: string;
}

const NODES: ArchNode[] = [
  { id: 'gateway', label: 'API Gateway (Spring Boot)', layer: 'Edge', protocol: 'HTTPS / JWT HS256', owner: 'Sarah Jenkins', status: 'Healthy' },
  { id: 'orchestrator', label: 'Rational Agent Orchestrator', layer: 'Core', protocol: 'gRPC / Virtual Threads', owner: 'Alex Chen', status: 'Verified' },
  { id: 'mcp', label: 'MCP Tool Server', layer: 'Agent', protocol: 'JSON-RPC 2.0 / SSE', owner: 'David Kim', status: 'Verified' },
  { id: 'pgvector', label: 'PostgreSQL + pgvector', layer: 'Data', protocol: 'JDBC / HNSW Index', owner: 'Maria Lopez', status: 'Healthy' },
];

export const ArchitectureDiagramsPage: React.FC = () => {
  const { can } = useAuth();
  const [selectedNode, setSelectedNode] = useState<ArchNode>(NODES[1]);
  const [zoom, setZoom] = useState(100);
  const [layoutMode, setLayoutMode] = useState<'Layered' | 'Radial'>('Layered');

  const exportDiagramJson = () => {
    const payload = JSON.stringify({ workspace: 'Acme Corp Enterprise', layoutMode, nodes: NODES }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rational-ai-architecture.json';
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Architecture &amp; Diagrams</h1>
          <p className="text-sm text-slate-500">
            Interactive multi-agent system topology, service dependencies, and protocol verification
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom((z) => Math.max(70, z - 10))}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm"
          >
            −
          </button>
          <span className="text-xs font-mono px-2 text-slate-600">{zoom}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(130, z + 10))}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm"
          >
            +
          </button>
          <button
            onClick={() => setLayoutMode((m) => (m === 'Layered' ? 'Radial' : 'Layered'))}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50"
          >
            Auto Layout ({layoutMode})
          </button>
          <button
            onClick={exportDiagramJson}
            className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            Export Diagram
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Component Palette */}
        <div className="col-span-3 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 text-sm">Components ({NODES.length})</h2>
          <div className="space-y-2">
            {NODES.map((node) => (
              <button
                key={node.id}
                onClick={() => setSelectedNode(node)}
                className={`w-full text-left p-3 rounded-lg border text-sm transition-colors ${
                  selectedNode.id === node.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                }`}
              >
                <div className="font-semibold">{node.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{node.layer} Layer • {node.protocol}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Canvas */}
        <div className="col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between min-h-[420px]">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Topology Canvas • Acme Corp Enterprise v2.1</span>
            <span>0 cyclic edges</span>
          </div>

          <div
            style={{ transform: `scale(${zoom / 100})` }}
            className="my-auto transition-transform flex flex-col items-center gap-6"
          >
            <div
              onClick={() => setSelectedNode(NODES[0])}
              className="cursor-pointer px-5 py-3 bg-white border-2 border-sky-500 rounded-xl shadow-sm text-center w-64"
            >
              <div className="text-xs font-bold uppercase text-sky-600">Edge Gateway</div>
              <div className="font-semibold text-sm text-slate-900">API Gateway (Spring Boot)</div>
            </div>

            <div className="text-xs font-mono text-slate-400">↓ gRPC / Virtual Threads (2.4ms)</div>

            <div
              onClick={() => setSelectedNode(NODES[1])}
              className="cursor-pointer px-5 py-3 bg-white border-2 border-indigo-600 rounded-xl shadow-sm text-center w-72"
            >
              <div className="text-xs font-bold uppercase text-indigo-600">Core Engine</div>
              <div className="font-semibold text-sm text-slate-900">Rational Agent Orchestrator</div>
            </div>

            <div className="grid grid-cols-2 gap-6 w-full max-w-lg pt-2">
              <div
                onClick={() => setSelectedNode(NODES[2])}
                className="cursor-pointer px-4 py-3 bg-white border-2 border-emerald-500 rounded-xl shadow-sm text-center"
              >
                <div className="text-xs font-bold uppercase text-emerald-600">Agent Protocol</div>
                <div className="font-semibold text-sm text-slate-900">MCP Tool Server</div>
              </div>
              <div
                onClick={() => setSelectedNode(NODES[3])}
                className="cursor-pointer px-4 py-3 bg-white border-2 border-amber-500 rounded-xl shadow-sm text-center"
              >
                <div className="text-xs font-bold uppercase text-amber-600">Persistence</div>
                <div className="font-semibold text-sm text-slate-900">PostgreSQL + pgvector</div>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 text-center">
            Click any architecture node to inspect interfaces and ownership
          </div>
        </div>

        {/* Node Inspector */}
        <div className="col-span-3 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 text-sm">Node Inspector</h2>
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-xs text-slate-500">Component</div>
              <div className="font-semibold text-slate-900">{selectedNode.label}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Architecture Tier</div>
              <div className="font-medium text-slate-800">{selectedNode.layer}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Transport / Protocol</div>
              <div className="font-mono text-xs bg-slate-100 px-2 py-1 rounded mt-0.5">
                {selectedNode.protocol}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Assigned Owner</div>
              <div className="font-medium text-slate-800">{selectedNode.owner}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Verification Status</div>
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                {selectedNode.status}
              </span>
            </div>
          </div>
          {can('EDIT_ARCH') && (
            <button className="w-full py-2 border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50">
              Edit Node Constraints
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
