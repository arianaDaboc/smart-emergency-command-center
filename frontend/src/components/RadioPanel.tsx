import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useAction, usePolling } from './hooks';
import { Card, ErrorBox } from './ui';
import { time } from './format';
import type { RadioChannel } from '../types';

/**
 * Radio channel inside the application: messages between the dispatcher and the crews of one incident.
 * New messages appear immediately through the real-time connection.
 */
export default function RadioPanel({ url, quick = [], readOnly = false }: { url: string; quick?: string[]; readOnly?: boolean }) {
  const { user } = useAuth();
  const channel = usePolling(() => api.get<RadioChannel>(url), 5000, [url]);
  const [text, setText] = useState('');
  const act = useAction();
  const logRef = useRef<HTMLDivElement>(null);
  const count = channel.data?.messages.length ?? 0;

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [count]);

  const send = (msg: string) => act.run(async () => {
    const res = await api.post<RadioChannel>(url, { text: msg });
    channel.setData(res);
    setText('');
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) send(text.trim());
  };

  const messages = channel.data?.messages ?? [];
  return (
    <Card title="Radio channel">
      <div className="radio">
        <ErrorBox error={act.error ?? channel.error} />
        <div className="radio-log" ref={logRef} aria-live="polite">
          {messages.length === 0 && <p className="muted">No messages yet.</p>}
          {messages.map((m) => (
            <div key={m.id} className={`radio-msg ${m.sender === user?.fullName ? 'mine' : ''}`}>
              <span className="who">{m.sender} · {m.senderRole === 'CREW' ? 'Crew' : 'Dispatcher'} · {time(m.sentAt)}</span>
              {m.text}
            </div>
          ))}
        </div>
        {!readOnly && (
          <>
            {quick.length > 0 && (
              <div className="quick-msgs">
                {quick.map((q) => <button key={q} type="button" className="btn ghost small" disabled={act.busy} onClick={() => send(q)}>{q}</button>)}
              </div>
            )}
            <form className="radio-form" onSubmit={submit}>
              <input value={text} maxLength={500} placeholder="Type a message…" onChange={(e) => setText(e.target.value)} />
              <button className="btn primary" disabled={act.busy || !text.trim()}>Send</button>
            </form>
          </>
        )}
      </div>
    </Card>
  );
}
