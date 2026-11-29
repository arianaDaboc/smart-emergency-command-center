import { useState, type FormEvent } from 'react';
import { api } from '../../api';
import { useAction, usePolling } from '../../components/hooks';
import { Card, ErrorBox, Field, KeyValue } from '../../components/ui';
import { dateTime } from '../../components/format';
import type { DisasterStatus } from '../../types';

const EXAMPLES = ['Earthquake in Cluj-Napoca', 'Flooding along the Somes river', 'Explosion at an industrial site'];

/** Activate / Deactivate Disaster Mode */
export default function Disaster() {
  const status = usePolling(() => api.get<DisasterStatus>('/api/common/disaster'), 10000);
  const [scenario, setScenario] = useState('');
  const [confirmOff, setConfirmOff] = useState(false);
  const act = useAction();
  const d = status.data;

  const activate = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => {
      status.setData(await api.post<DisasterStatus>('/api/admin/disaster/activate', { scenario }));
      setScenario('');
    });
  };
  const deactivate = () => act.run(async () => {
    status.setData(await api.post<DisasterStatus>('/api/admin/disaster/deactivate'));
    setConfirmOff(false);
  });

  return (
    <div className="page two-col">
      <Card title="Disaster mode">
        <ErrorBox error={act.error ?? status.error} />
        {d?.active ? (
          <>
            <div className="alert error"><b>Disaster mode is ACTIVE.</b> Every user sees the red banner.</div>
            <KeyValue items={[
              ['Scenario', <b>{d.scenario}</b>],
              ['Active since', dateTime(d.since)],
              ['Declared by', d.activatedBy],
            ]} />
            {!confirmOff ? (
              <div className="row"><button className="btn danger-outline" onClick={() => setConfirmOff(true)}>Deactivate disaster mode</button></div>
            ) : (
              <div className="confirm">
                <p><b>End disaster mode?</b> The banner disappears and Smart Dispatch returns to at most 3 ambulances per incident.</p>
                <div className="row">
                  <button className="btn danger" disabled={act.busy} onClick={deactivate}>Yes, deactivate</button>
                  <button className="btn ghost" onClick={() => setConfirmOff(false)}>Cancel</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <form className="form" onSubmit={activate}>
            <div className="alert info">Disaster mode is not active.</div>
            <Field label="Disaster scenario" error={act.fields.scenario}>
              <input value={scenario} maxLength={255} placeholder="e.g. Earthquake in Cluj-Napoca" onChange={(e) => setScenario(e.target.value)} />
            </Field>
            <div className="quick-msgs">
              {EXAMPLES.map((x) => <button key={x} type="button" className="btn ghost small" onClick={() => setScenario(x)}>{x}</button>)}
            </div>
            <div className="row"><button className="btn danger" disabled={act.busy || !scenario.trim()}>Activate disaster mode</button></div>
          </form>
        )}
      </Card>
      <Card title="What changes in disaster mode">
        <ul className="plain-list">
          <li><b>Every user</b> (patients, dispatchers, crews, doctors) sees a red banner with the scenario, on every page, in real time.</li>
          <li><b>Smart Dispatch</b> recommends up to <b>6 ambulances</b> per incident instead of 3 (one ambulance for every 4 affected people), for mass-casualty incidents.</li>
          <li>Priorities, SOS requests and the automatic assignment of the nearest ambulance keep working as usual.</li>
          <li>Activation and deactivation are written in the audit log, with the administrator who made them.</li>
        </ul>
      </Card>
    </div>
  );
}
