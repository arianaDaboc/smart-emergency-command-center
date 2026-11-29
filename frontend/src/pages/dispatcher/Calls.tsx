import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { useAction, usePolling } from '../../components/hooks';
import { Card, Empty, ErrorBox, Field } from '../../components/ui';
import { dateTime } from '../../components/format';
import type { CallOutcome, PhoneCallView } from '../../types';

const OUTCOMES: Record<CallOutcome, string> = {
  OPEN: 'Open', INCIDENT_CREATED: 'Incident created', ADVICE_GIVEN: 'Advice given', NO_ACTION: 'No action needed',
};
const EMPTY = { callerName: '', callerPhone: '', address: '', summary: '' };

/** Phone call log: every call received by the dispatch center is recorded and can become an incident. */
export default function Calls() {
  const nav = useNavigate();
  const list = usePolling(() => api.get<PhoneCallView[]>('/api/dispatcher/calls'));
  const [f, setF] = useState(EMPTY);
  const act = useAction();
  const upd = useAction();

  const submit = (e: FormEvent, thenCreateIncident: boolean) => {
    e.preventDefault();
    act.run(async () => {
      const c = await api.post<PhoneCallView>('/api/dispatcher/calls', {
        callerName: f.callerName || null, callerPhone: f.callerPhone, address: f.address || null, summary: f.summary,
      });
      setF(EMPTY);
      list.reload();
      if (thenCreateIncident) nav(`/dispatcher/new?callId=${c.id}`);
    });
  };

  const setOutcome = (c: PhoneCallView, outcome: CallOutcome) => upd.run(async () => {
    await api.patch(`/api/dispatcher/calls/${c.id}`, { outcome });
    list.reload();
  });

  return (
    <div className="page">
      <div className="two-col">
        <Card title="Log an incoming call">
          <form className="form" onSubmit={(e) => submit(e, false)}>
            <ErrorBox error={act.error} />
            <Field label="Caller phone" error={act.fields.callerPhone}>
              <input value={f.callerPhone} onChange={(e) => setF({ ...f, callerPhone: e.target.value })} placeholder="+40 7xx xxx xxx" />
            </Field>
            <Field label="Caller name (optional)" error={act.fields.callerName}>
              <input value={f.callerName} maxLength={120} onChange={(e) => setF({ ...f, callerName: e.target.value })} />
            </Field>
            <Field label="Address / location given by the caller">
              <input value={f.address} maxLength={255} onChange={(e) => setF({ ...f, address: e.target.value })} />
            </Field>
            <Field label="What happened" error={act.fields.summary}>
              <textarea rows={3} maxLength={1000} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
            </Field>
            <div className="row">
              <button className="btn primary" disabled={act.busy} onClick={(e) => submit(e, true)} type="button">Save and create incident</button>
              <button className="btn ghost" disabled={act.busy}>Save call only</button>
            </div>
          </form>
        </Card>
        <Card title="Call log">
          <ErrorBox error={upd.error ?? list.error} />
          {list.data && list.data.length === 0 && <Empty>No calls recorded yet.</Empty>}
          {list.data && list.data.length > 0 && (
            <div className="table-scroll">
              <table className="table">
                <thead><tr><th>Received</th><th>Caller</th><th>Summary</th><th>Outcome</th><th /></tr></thead>
                <tbody>
                  {list.data.map((c) => (
                    <tr key={c.id}>
                      <td>{dateTime(c.receivedAt)}<div className="muted small">{c.receivedBy}</div></td>
                      <td>{c.callerName ?? '-'}<div className="muted small">{c.callerPhone}</div></td>
                      <td>{c.summary}{c.address && <div className="muted small">{c.address}</div>}</td>
                      <td>
                        {c.incidentId ? <Link to={`/dispatcher/incidents/${c.incidentId}`}>Incident #{c.incidentId}</Link> : (
                          <select value={c.outcome} disabled={upd.busy} onChange={(e) => setOutcome(c, e.target.value as CallOutcome)}>
                            {(['OPEN', 'ADVICE_GIVEN', 'NO_ACTION'] as CallOutcome[]).map((o) => <option key={o} value={o}>{OUTCOMES[o]}</option>)}
                          </select>
                        )}
                      </td>
                      <td>{!c.incidentId && <Link className="btn ghost small" to={`/dispatcher/new?callId=${c.id}`}>Create incident</Link>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
