import React, { useEffect, useState } from 'react';

interface MermaidViewProps {
  id: string;
  code: string;
}

export const MermaidView: React.FC<MermaidViewProps> = ({ id, code }) => {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    import('mermaid')
      .then(({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
        return mermaid.render(`diagram-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`, code);
      })
      .then(({ svg: renderedSvg }) => {
        if (active) {
          setSvg(renderedSvg);
          setError('');
        }
      })
      .catch((renderError: unknown) => {
        if (active) setError(renderError instanceof Error ? renderError.message : 'Diagram could not be rendered.');
      });
    return () => {
      active = false;
    };
  }, [code, id]);

  if (error) {
    return <pre className="overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{error}\n\n{code}</pre>;
  }
  if (!svg) return <p className="text-sm text-slate-500">Rendering diagram…</p>;
  return <div className="overflow-auto" dangerouslySetInnerHTML={{ __html: svg }} />;
};
