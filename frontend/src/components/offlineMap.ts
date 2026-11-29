// Map that keeps working without internet.
// Every OpenStreetMap tile that is shown is also saved in the browser (Cache Storage). Without internet the
// saved tiles are used; a tile that was never saved is drawn as a plain grid, so markers stay visible.
import L from 'leaflet';

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CACHE = 'secc-map-tiles-v1';
const MAX_TILES = 4000;
let writes = 0;

const hasCache = () => typeof caches !== 'undefined';

function tileUrl(z: number, x: number, y: number) {
  return TILE_URL.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
}

/** Keeps the cache under MAX_TILES by removing the oldest entries. */
async function trim(cache: Cache) {
  const keys = await cache.keys();
  for (let k = 0; k < keys.length - MAX_TILES; k++) await cache.delete(keys[k]);
}

async function fetchAndStore(url: string): Promise<Blob> {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`tile ${res.status}`);
  if (hasCache()) {
    try {
      const cache = await caches.open(CACHE);
      await cache.put(url, res.clone());
      if (++writes % 200 === 0) trim(cache);
    } catch { /* storage full or unavailable: the map still works online */ }
  }
  return res.blob();
}

async function fromCache(url: string): Promise<Blob | null> {
  if (!hasCache()) return null;
  try {
    const hit = await (await caches.open(CACHE)).match(url);
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

/** Plain tile with a grid, used when there is no internet and the tile was never saved. */
function placeholder(): string {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#eef1f5';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#d0d5dd';
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
  }
  return c.toDataURL();
}
let placeholderUrl: string | null = null;

export type TileSource = 'network' | 'cache' | 'none';

/** Leaflet tile layer that saves tiles and falls back to the saved ones offline. */
export function createOfflineTileLayer(onTile: (source: TileSource) => void): L.TileLayer {
  const Layer = L.TileLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback) {
      const img = document.createElement('img');
      img.alt = '';
      img.setAttribute('role', 'presentation');
      const url = tileUrl(coords.z, coords.x, coords.y);
      const show = (src: string, source: TileSource, revoke: boolean) => {
        img.onload = () => { if (revoke) URL.revokeObjectURL(src); done(undefined, img); };
        img.onerror = () => done(new Error('tile'), img);
        img.src = src;
        onTile(source);
      };
      (async () => {
        if (navigator.onLine) {
          try {
            const blob = await fetchAndStore(url);
            show(URL.createObjectURL(blob), 'network', true);
            return;
          } catch { /* network failed: try the saved tile */ }
        }
        const saved = await fromCache(url);
        if (saved) show(URL.createObjectURL(saved), 'cache', true);
        else show(placeholderUrl ??= placeholder(), 'none', false);
      })();
      return img;
    },
  });
  return new (Layer as unknown as new (url: string, o: L.TileLayerOptions) => L.TileLayer)(TILE_URL, {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
}

function lon2x(lng: number, z: number) { return Math.floor(((lng + 180) / 360) * 2 ** z); }
function lat2y(lat: number, z: number) {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
}

/**
 * Saves the tiles of the visible area for the current zoom and the next two zoom levels (max. 600 tiles),
 * e.g. before the ambulance leaves the area with mobile coverage. Returns the number of saved tiles.
 */
export async function saveAreaOffline(map: L.Map, onProgress?: (done: number, total: number) => void): Promise<number> {
  if (!hasCache()) throw new Error('Offline storage is available only on localhost or over HTTPS');
  const b = map.getBounds();
  const z0 = Math.round(map.getZoom());
  const urls: string[] = [];
  for (let z = z0; z <= Math.min(z0 + 2, 18); z++) {
    const x1 = lon2x(b.getWest(), z), x2 = lon2x(b.getEast(), z);
    const y1 = lat2y(b.getNorth(), z), y2 = lat2y(b.getSouth(), z);
    for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) urls.push(tileUrl(z, x, y));
  }
  const list = urls.slice(0, 600);
  const cache = await caches.open(CACHE);
  let done = 0;
  for (let k = 0; k < list.length; k += 6) {          // 6 requests at a time, polite to the tile servers
    await Promise.all(list.slice(k, k + 6).map(async (u) => {
      try {
        if (!(await cache.match(u))) await fetchAndStore(u);
      } catch { /* skip a failed tile */ }
      done++;
    }));
    onProgress?.(done, list.length);
  }
  return list.length;
}

/** Browser online/offline state. */
export function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
}
