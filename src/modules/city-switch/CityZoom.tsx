// "Change city": search on top, a map with one small dot per city, and a list that follows the map.
// Only shows things; the cities and their state come from the caller.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useKeyboardInset } from '@/lib/keyboard/useKeyboardInset';
import { ATTR, TILE_REF_URL, TILE_URL } from '@/modules/home-map/basemapTiles';
import { flag, type City } from './cityList';
import { matchCities } from './matchCities';
type Props = {
  open: boolean; onClose: () => void; cities: City[]; current: string;
  state: 'ready' | 'loading' | 'error'; onPick: (slug: string) => void; onRetry: () => void;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dot = (name: string, on: boolean, named: boolean) => L.divIcon({
  className: '', iconSize: [28, 28], iconAnchor: [14, 14],
  html: `<span style="position:relative;display:block;width:28px;height:28px"><span style="position:absolute;left:8px;top:8px;width:${on ? 14 : 10}px;height:${on ? 14 : 10}px;border-radius:50%;box-sizing:border-box;background:${on ? '#FFA600' : '#fff'};border:2px solid #171920"></span>${named ? `<span style="position:absolute;left:25px;top:6px;white-space:nowrap;font-size:12px;font-weight:700;color:${on ? '#FFA600' : '#fff'};text-shadow:0 1px 4px #000">${name}</span>` : ''}</span>`,
});

export function CityZoom({ open, onClose, cities, current, state, onPick, onRetry }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const reset = useRef<() => void>(() => {});
  const [query, setQuery] = useState('');
  // Set once the person has moved closer: the list then holds only the cities on the map.
  const [view, setView] = useState<L.LatLngBounds | null>(null);
  // The results stay above the phone keyboard.
  const { inset } = useKeyboardInset(open);
  const pick = useRef(onPick);
  // eslint-disable-next-line react-hooks/refs -- the map's handlers call the latest one
  pick.current = onPick;

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new opening starts with an empty search
    setQuery('');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || state !== 'ready' || !box.current) return;
    setView(null);
    const map = L.map(box.current, { zoomControl: false, worldCopyJump: true, minZoom: 1 });
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILE_URL, { attribution: ATTR, maxNativeZoom: 16 }).addTo(map);
    L.tileLayer(TILE_REF_URL, { maxNativeZoom: 16 }).addTo(map);
    const all = L.latLngBounds(cities.map((c) => [c.lat, c.lng]));
    const fit = () => map.fitBounds(all, { padding: [30, 45], maxZoom: 6, animate: false });
    fit();
    const start = map.getZoom();
    const marks = cities.map((c) => ({
      c, m: L.marker([c.lat, c.lng], { icon: dot(esc(c.name), false, false), title: c.name, zIndexOffset: c.slug === current ? 1000 : 0 })
        .on('click', () => pick.current(c.slug)).addTo(map),
    }));
    // Your city is always named; the others once there is room.
    const draw = () => marks.forEach(({ c, m }) => m.setIcon(dot(esc(c.name), c.slug === current, c.slug === current || map.getZoom() >= 4 || cities.length <= 3)));
    draw();
    map.on('moveend', () => { draw(); setView(map.getZoom() > start ? map.getBounds() : null); });
    map.on('click', (e: L.LeafletMouseEvent) => map.setView(e.latlng, Math.min(map.getZoom() + 3, 9)));
    reset.current = () => { fit(); setView(null); };
    return () => { map.remove(); };
  }, [open, state, cities, current]);

  if (!open) return null;
  const here = cities.find((c) => c.slug === current);
  const far = (c: City) => (here ? L.latLng(here.lat, here.lng).distanceTo([c.lat, c.lng]) : -c.week);
  const asked = query.trim();
  const found = matchCities(cities, asked);
  const missed = !!asked && !found.length;
  const shown = found.length ? found
    : view && !asked ? cities.filter((c) => view.contains([c.lat, c.lng])).sort((a, b) => b.week - a.week)
    : [...cities].sort((a, b) => far(a) - far(b));
  const title = found.length ? count(found.length, 'city found', 'cities found')
    : view && !asked ? count(shown.length, 'city on this map', 'cities on this map') : count(cities.length, 'city', 'cities');
  const order = found.length ? 'tap one' : view && !asked ? 'most events first' : here ? `closest to ${here.name} first` : 'most events first';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Change city" style={{ position: 'fixed', inset: 0, bottom: inset, zIndex: 9000, display: 'flex', flexDirection: 'column', background: '#171920', color: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 18 }}>Where are you dancing?</b>
          <span style={{ fontSize: 13, color: '#c9cbd3' }}>Tap a city to see its events.</span>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 22, background: '#11121a', border: '1px solid #3a3e4c', color: '#fff', fontSize: 18 }}>&#10005;</button>
      </div>
      <div style={{ padding: '0 12px 10px' }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search city or country" aria-label="Search city or country" enterKeyHint="search" autoComplete="off" disabled={state !== 'ready'}
          style={{ width: '100%', minHeight: 48, padding: '0 14px', fontSize: 16, color: '#fff', background: '#11121a', border: '1px solid #3a3e4c', borderRadius: 12 }} />
      </div>
      {state === 'loading' && <p role="status" style={{ padding: 20, textAlign: 'center' }}>Loading cities&hellip;</p>}
      {state === 'error' && (
        <div style={{ padding: 20, textAlign: 'center' }}>
          <p role="alert">We could not load the cities.</p>
          <button type="button" onClick={onRetry} style={{ minHeight: 44, padding: '0 20px', borderRadius: 22, background: '#FFA600', color: '#000', fontWeight: 700 }}>Try again</button>
        </div>
      )}
      {state === 'ready' && (
        <>
          {/* While typing, the map steps aside so the results stay above the keyboard. */}
          <div style={{ display: asked ? 'none' : 'block', position: 'relative', isolation: 'isolate', height: 'min(190px, 28dvh)', flexShrink: 0 }}>
            <div ref={box} data-testid="city-map" style={{ position: 'absolute', inset: 0, background: '#222326' }} />
            {view && <button type="button" onClick={() => reset.current()} style={{ position: 'absolute', left: 8, top: 8, zIndex: 1000, minHeight: 44, padding: '0 14px', borderRadius: 22, background: 'rgba(10,10,11,.92)', border: '1px solid rgba(255,255,255,.18)', color: '#fff', fontSize: 13, fontWeight: 700 }}>&#8249; All cities</button>}
            {!view && cities.length > 20 && <span style={{ position: 'absolute', left: '50%', bottom: 6, transform: 'translateX(-50%)', zIndex: 1000, whiteSpace: 'nowrap', padding: '4px 10px', borderRadius: 12, background: 'rgba(10,10,11,.85)', fontSize: 12, pointerEvents: 'none' }}>Tap the map to move closer</span>}
          </div>
          {missed && <p role="status" style={{ padding: '10px 12px 0', fontSize: 14 }}>No city called &ldquo;{query.trim()}&rdquo; here yet.</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 12px 6px', fontSize: 12, color: '#8b8e99' }}>
            <b style={{ color: '#fff' }}>{title}</b><span>{order}</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 12px 14px' }}>
            {shown.map((c) => (
              <button key={c.slug} type="button" onClick={() => onPick(c.slug)} aria-current={c.slug === current || undefined} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 56, padding: '0 10px', textAlign: 'left', borderBottom: '1px solid #2a2d38', background: c.slug === current ? 'rgba(255,166,0,.1)' : 'transparent' }}>
                <span aria-hidden="true" style={{ fontSize: 20 }}>{flag(c.code)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</b>
                  <span style={{ display: 'block', fontSize: 12, color: '#8b8e99' }}>{c.country}</span>
                </span>
                <span style={{ fontSize: 12, color: '#c9cbd3', whiteSpace: 'nowrap' }}>{count(c.week, 'event', 'events')} this week</span>
                {c.slug === current
                  ? <span style={{ fontSize: 11, fontWeight: 700, color: '#FFA600', border: '1px solid #FFA600', borderRadius: 10, padding: '3px 8px', whiteSpace: 'nowrap' }}>Your city</span>
                  : <span aria-hidden="true" style={{ color: '#8b8e99' }}>&#8250;</span>}
              </button>
            ))}
            {cities.length <= 3 && !asked && <p style={{ margin: '12px 0', padding: 12, border: '1px dashed #3a3e4c', borderRadius: 12, textAlign: 'center', fontSize: 13, color: '#8b8e99' }}>More cities show up here by themselves as soon as they have events.</p>}
          </div>
        </>
      )}
    </div>, document.body);
}
