import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import type { DisasterStatus, Role } from '../types';
import { dateTime, label } from './format';
import { useLiveStatus, usePolling } from './hooks';

const NAV: Record<Role, { to: string; text: string }[]> = {
  PATIENT: [
    { to: '/patient', text: 'My emergency' },
    { to: '/patient/card', text: 'Medical card' },
    { to: '/patient/contacts', text: 'Emergency contacts' },
  ],
  DISPATCHER: [
    { to: '/dispatcher', text: 'Dashboard' },
    { to: '/dispatcher/new', text: 'New incident' },
    { to: '/dispatcher/calls', text: 'Phone calls' },
    { to: '/dispatcher/resources', text: 'Resources' },
  ],
  CREW: [{ to: '/crew', text: 'Assigned emergency' }],
  DOCTOR: [{ to: '/doctor', text: 'Incoming patients' }],
  ADMIN: [
    { to: '/admin', text: 'System status' },
    { to: '/admin/users', text: 'Users' },
    { to: '/admin/audit', text: 'Audit log' },
    { to: '/admin/disaster', text: 'Disaster mode' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const live = useLiveStatus();
  // Disaster Mode banner: reloaded immediately when the administrator changes it (real-time event)
  const disaster = usePolling(() => api.get<DisasterStatus>('/api/common/disaster'), 30000, [user?.userId]);
  if (!user) return null;
  const d = disaster.data;
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>✚</span>
          <span>Smart Emergency <b>Command Center</b></span>
        </div>
        <nav>
          {NAV[user.role].map((n) => (
            <NavLink key={n.to} to={n.to} end>{n.text}</NavLink>
          ))}
        </nav>
        <div className="userbox">
          <span className={`live-chip ${live.connected ? 'on' : 'off'}`}
            title={live.connected ? `Real-time updates active (server ${live.instance ?? '-'})` : 'Real-time connection lost: refreshing every 5 seconds'}>
            {live.connected ? 'Live' : 'Reconnecting'}
          </span>
          <span className="user-name">{user.fullName}</span>
          <span className="role-chip">{label(user.role)}</span>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </header>
      {d?.active && (
        <div className="disaster-banner" role="alert">
          ⚠ DISASTER MODE: {d.scenario} · since {dateTime(d.since)}
          {user.role === 'PATIENT' && <span className="disaster-note"> · Your SOS is still handled; response times may be longer.</span>}
        </div>
      )}
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
