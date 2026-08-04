import React, { useState } from 'react';
import ArticleChat from './ArticleChat';
import '../styles/ChatWidget.css';

/**
 * Floating chat bubble (bottom-right) that slides open a side panel with the
 * per-article chat, instead of taking up permanent space on the page.
 */
function ChatWidget({ pmcid }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`chat-widget-toggle ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Cerrar chat' : 'Pregúntale al artículo'}
      >
        {open ? '✕' : '💬'}
      </button>

      <div className={`chat-widget-panel ${open ? 'open' : ''}`}>
        <div className="chat-widget-header">
          <span>Pregúntale al artículo</span>
          <button type="button" className="chat-widget-close" onClick={() => setOpen(false)}>
            ✕
          </button>
        </div>
        <div className="chat-widget-body">
          <ArticleChat pmcid={pmcid} />
        </div>
      </div>

      {open && <div className="chat-widget-backdrop" onClick={() => setOpen(false)} />}
    </>
  );
}

export default ChatWidget;
