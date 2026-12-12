import React, { useState, useEffect } from 'react';

const BACKEND_URL = 'http://localhost:8081';

export default function App() {
  const [tenant, setTenant] = useState('tenant-alpha');
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState([]);
  const [streamingReply, setStreamingReply] = useState('');
  const [streamingPrompt, setStreamingPrompt] = useState('');
  const [keyMeta, setKeyMeta] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadTenantData = async (activeTenant) => {
    try {
      const [histRes, keyRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/history`, { headers: { 'X-Tenant-ID': activeTenant } }),
        fetch(`${BACKEND_URL}/api/tenant/key-info`, { headers: { 'X-Tenant-ID': activeTenant } })
      ]);
      if (histRes.ok) setHistory(await histRes.json());
      if (keyRes.ok) setKeyMeta(await keyRes.json());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    setStreamingReply('');
    setStreamingPrompt('');
    loadTenantData(tenant);
  }, [tenant]);

  const sendStreamingPrompt = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const currentPrompt = prompt;
    setPrompt('');
    setStreamingPrompt(currentPrompt);
    setStreamingReply('');
    setLoading(true);

    try {
      const response = await fetch(`${BACKEND_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': tenant
        },
        body: JSON.stringify({ prompt: currentPrompt })
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (raw === '[DONE]') continue;
          try {
            const parsed = JSON.parse(raw);
            if (parsed.token) {
              setStreamingReply((prev) => prev + parsed.token);
            }
          } catch (_) { }
        }
      }
      setStreamingPrompt('');
      setStreamingReply('');
      await loadTenantData(tenant);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 920, margin: '36px auto', padding: '0 20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, gap: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24 }}>Rational-AI Multi-Tenant SSE Console</h1>
          <p style={{ margin: '6px 0 0', color: '#94a3b8', fontSize: 13 }}>
            WSL2 kind &bull; PostgreSQL 17 PVC + RLS &bull; Dynamic Tenant Keys &bull; LiteLLM &bull; Ollama (qwen2.5:14b-instruct)
          </p>
          {keyMeta && (
            <div style={{ marginTop: 10, display: 'inline-flex', gap: 14, background: '#1e293b', padding: '6px 12px', borderRadius: 6, fontSize: 12, color: '#cbd5e1', border: '1px solid #334155' }}>
              <span>Virtual Key: <strong style={{ color: '#38bdf8' }}>{keyMeta.maskedKey}</strong></span>
              <span>Budget: <strong>${keyMeta.maxBudget}</strong></span>
              <span>Rate Limit: <strong>{keyMeta.rpmLimit} RPM</strong></span>
            </div>
          )}
        </div>
        <div>
          <label style={{ marginRight: 8, fontSize: 14, color: '#cbd5e1' }}>Active Tenant:</label>
          <select
            value={tenant}
            onChange={(e) => setTenant(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 6, background: '#1e293b', color: '#fff', border: '1px solid #334155' }}
          >
            <option value="tenant-alpha">tenant-alpha</option>
            <option value="tenant-beta">tenant-beta</option>
            <option value="tenant-gamma">tenant-gamma</option>
          </select>
        </div>
      </header>

      <form onSubmit={sendStreamingPrompt} style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={`Stream prompt to qwen2.5:14b-instruct as ${tenant}...`}
          style={{ flex: 1, padding: '12px 14px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#fff' }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{ padding: '12px 20px', borderRadius: 8, border: 'none', background: '#3b82f6', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
        >
          {loading ? 'Streaming...' : 'Stream'}
        </button>
      </form>

      {streamingPrompt && (
        <div style={{ background: '#172554', padding: 16, borderRadius: 8, marginBottom: 16, border: '1px solid #3b82f6' }}>
          <div style={{ fontSize: 12, color: '#93c5fd', marginBottom: 6 }}>Live SSE Stream ({tenant})</div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Q: {streamingPrompt}</div>
          <div style={{ color: '#f8fafc', whiteSpace: 'pre-wrap' }}>A: {streamingReply || '...'}</div>
        </div>
      )}

      <section>
        <h2 style={{ fontSize: 16, color: '#cbd5e1', marginBottom: 12 }}>
          RLS-Isolated Persistent History ({tenant})
        </h2>
        {history.length === 0 && !streamingPrompt && (
          <p style={{ color: '#64748b' }}>No messages recorded for {tenant} yet.</p>
        )}
        {history.map((item) => (
          <div key={item.id} style={{ background: '#1e293b', padding: 16, borderRadius: 8, marginBottom: 12, border: '1px solid #334155' }}>
            <div style={{ fontSize: 12, color: '#38bdf8', marginBottom: 6 }}>Tenant: {item.tenant_id}</div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Q: {item.prompt}</div>
            <div style={{ color: '#e2e8f0', whiteSpace: 'pre-wrap' }}>A: {item.response}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
