import React, { useState, useRef, useEffect } from 'react';
import { sendChatMessage } from '../lib/api';
import '../styles/ArticlePage.css';

function ArticleChat({ pmcid }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    const nextMessages = [...messages, { role: 'user', content: question }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const { answer } = await sendChatMessage(pmcid, question, messages);
      setMessages([...nextMessages, { role: 'assistant', content: answer }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="article-chat">
      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="chat-empty">
            Pregunta lo que quieras sobre este artículo — la respuesta se basa solo en su texto.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble chat-bubble-${m.role}`}>
            {m.content}
          </div>
        ))}
        {loading && (
          <div className="chat-bubble chat-bubble-assistant chat-bubble-loading">Pensando…</div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="no-results-message">{error}</p>}

      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu pregunta…"
          className="chat-input"
        />
        <button type="submit" className="chat-send-button" disabled={loading}>
          Enviar
        </button>
      </form>
    </div>
  );
}

export default ArticleChat;
