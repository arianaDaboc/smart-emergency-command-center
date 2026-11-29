// Real-time updates: one WebSocket per browser tab. The server sends {"type":"change"} after every change;
// the pages listen and reload their data. If the connection drops, it reconnects (to any healthy server).
import { getToken } from './api';

type Listener = (area: string) => void;
type StatusListener = () => void;

const listeners = new Set<Listener>();
const statusListeners = new Set<StatusListener>();
let socket: WebSocket | null = null;
let connected = false;
let instance: string | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let ping: ReturnType<typeof setInterval> | null = null;
let wanted = false;

function setConnected(v: boolean, inst?: string | null) {
  connected = v;
  if (inst !== undefined) instance = inst;
  statusListeners.forEach((l) => l());
}

function open() {
  const token = getToken();
  if (!token || !wanted || typeof WebSocket === 'undefined') return;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${window.location.host}/ws?token=${encodeURIComponent(token)}`);
  socket = ws;
  ws.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'hello') setConnected(true, msg.instance ?? null);
      else if (msg.type === 'change') listeners.forEach((l) => l(msg.area));
    } catch { /* ignore malformed messages */ }
  };
  ws.onopen = () => {
    if (ping) clearInterval(ping);
    ping = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send('ping'); }, 25000);
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (ping) { clearInterval(ping); ping = null; }
    setConnected(false, null);
    if (wanted && !retry) retry = setTimeout(() => { retry = null; open(); }, 3000);
  };
  ws.onerror = () => ws.close();
}

/** Starts the connection after login. */
export function startLive() {
  wanted = true;
  if (!socket) open();
}

/** Stops the connection at logout. */
export function stopLive() {
  wanted = false;
  if (retry) { clearTimeout(retry); retry = null; }
  socket?.close();
  socket = null;
  setConnected(false, null);
}

export function onLiveChange(l: Listener) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function onLiveStatus(l: StatusListener) {
  statusListeners.add(l);
  return () => { statusListeners.delete(l); };
}

export function liveStatus() {
  return { connected, instance };
}
