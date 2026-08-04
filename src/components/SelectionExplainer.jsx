import React, { useEffect, useRef, useState } from 'react';
import { explainTerm } from '../lib/api';
import '../styles/SelectionExplainer.css';

const MAX_TERM_LENGTH = 120;

/**
 * Wrap any block of article text in this. Select a word/phrase inside it and
 * a small "Explicar" button appears near the selection (the standard
 * highlight-to-act pattern — Kindle "look up", Google Docs comments — rather
 * than hijacking the native right-click menu, which would break normal
 * copy/paste).
 */
function SelectionExplainer({ children, context }) {
  const containerRef = useRef(null);
  const [button, setButton] = useState(null); // { x, y, term }
  const [popover, setPopover] = useState(null); // { x, y, term, text, loading, error }

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      const text = selection?.toString().trim();

      if (!text || text.length < 2 || text.length > MAX_TERM_LENGTH || selection.isCollapsed) {
        setButton(null);
        return;
      }

      const anchorNode = selection.anchorNode;
      if (!containerRef.current || !anchorNode || !containerRef.current.contains(anchorNode)) {
        setButton(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setButton({ x: rect.left + rect.width / 2, y: rect.top, term: text });
      setPopover(null);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  const handleExplain = async () => {
    if (!button) return;
    const { term, x, y } = button;
    setPopover({ x, y, term, text: '', loading: true, error: null });
    setButton(null);

    try {
      const { explanation } = await explainTerm(term, context);
      setPopover((prev) => (prev && prev.term === term ? { ...prev, text: explanation, loading: false } : prev));
    } catch (err) {
      setPopover((prev) => (prev && prev.term === term ? { ...prev, loading: false, error: err.message } : prev));
    }
  };

  return (
    <div ref={containerRef} className="selection-explainer-scope">
      {children}

      {button && (
        <button
          type="button"
          className="explain-trigger"
          style={{ left: button.x, top: button.y }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleExplain}
        >
          ✨ Explicar
        </button>
      )}

      {popover && (
        <div className="explain-popover" style={{ left: popover.x, top: popover.y }}>
          <button type="button" className="explain-popover-close" onClick={() => setPopover(null)}>
            ✕
          </button>
          <p className="explain-popover-term">{popover.term}</p>
          {popover.loading && <p className="explain-popover-text">Buscando definición…</p>}
          {popover.error && <p className="explain-popover-text explain-popover-error">{popover.error}</p>}
          {!popover.loading && !popover.error && <p className="explain-popover-text">{popover.text}</p>}
        </div>
      )}
    </div>
  );
}

export default SelectionExplainer;
