// "Change city": the map pulls back to every city with something on. Only shows things; the list and its state come from the caller.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import { ATTR, TILE_REF_URL, TILE_URL } from '@/modules/home-map/basemapTiles';

export type City = { slug: string; name: string; country: string; code: string; lat: number; lng: number; week: number };
type Props = {
  open: boolean; onClose: () => void; cities: City[]; current: string;
  state: 'ready' | 'loading' | 'error'; onPick: (slug: string) => void; onRetry: () => void;
};

export const flag = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dot = (text: string, on: boolean) => L.divIcon({
  className: '', iconSize: [0, 0],
  html: `<span style="position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;min-width:44px;min-height:44px;padding:0 11px;border-radius:22px;font-size:14px;font-weight:700;background:${on ? '#FFA600' : '#171920'};color:${on ? '#000' : '#fff'};border:1px solid #FFA600">${text}</span>`,
});

export function CityZoom({ open, onClose, cities, current, state, onPick, onRetry }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const asked = fold(query.trim());
  const found = asked ? cities.filter((c) => fold(`${c.name} ${c.country}`).includes(asked)) : [];
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || state !== 'ready' || !box.current) return;
    const here = cities.find((c) => c.slug === current);
    const map = L.map(box.current, { zoomControl: false, worldCopyJump: true, minZoom: 1 });
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILE_URL, { attribution: ATTR, maxNativeZoom: 16 }).addTo(map);
    L.tileLayer(TILE_REF_URL, { maxNativeZoom: 16 }).addTo(map);
    // Cities close together merge into one dot until it is tapped.
    const group = L.markerClusterGroup({
      // Zoomed in, the name pills are wider than the dots are apart, so merge from further away.
      maxClusterRadius: (zoom: number) => (zoom < 4 ? 60 : 100), showCoverageOnHover: false,
      // The dot holding the current city says so, so the visitor still sees where they are.
      iconCreateFunction: (cl) => (here && cl.getAllChildMarkers().some((m) => m.options.title === here.name)
        ? dot(`<span style="text-align:center;line-height:1.15">${flag(here.code)} ${esc(here.name)}<br><span style="font-size:12px">+${cl.getChildCount() - 1} ${cl.getChildCount() === 2 ? 'city' : 'cities'}</span></span>`, true)
        : dot(`${cl.getChildCount()} cities`, false)),
    });
    cities.forEach((c) => group.addLayer(
      L.marker([c.lat, c.lng], { icon: dot(`${flag(c.code)} ${esc(c.name)} &middot; ${c.week}`, c.slug === current), title: c.name })
        .on('click', () => pick.current(c.slug)),
    ));
    map.addLayer(group);
    // Start pulled in on the current city, then pull back to show them all.
    if (here) map.setView([here.lat, here.lng], 9, { animate: false });
    const all = L.latLngBounds(cities.map((c) => [c.lat, c.lng]));
    const t = setTimeout(() => map.flyToBounds(all, { padding: [50, 40], duration: 0.6 }), 60);
    return () => { clearTimeout(t); map.remove(); };
  }, [open, state, cities, current]);

  if (!open) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Change city" style={{ position: 'fixed', inset: 0, zIndex: 9000, display: 'flex', flexDirection: 'column', background: '#171920', color: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 18 }}>Where are you dancing?</b>
          <span style={{ fontSize: 13, color: '#c9cbd3' }}>Tap a city. The number is events this week.</span>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 22, background: '#11121a', border: '1px solid #3a3e4c', color: '#fff', fontSize: 18 }}>&#10005;</button>
      </div>
      <div style={{ position: 'relative', isolation: 'isolate', flex: 1, minHeight: 0, background: '#11121a' }}>
        {state === 'ready' && <div ref={box} style={{ position: 'absolute', inset: 0, background: '#222326' }} />}
        {state === 'loading' && <p role="status" style={{ padding: 20, textAlign: 'center' }}>Loading cities&hellip;</p>}
        {state === 'error' && (
          <div style={{ padding: 20, textAlign: 'center' }}>
            <p role="alert">We could not load the cities.</p>
            <button type="button" onClick={onRetry} style={{ minHeight: 44, padding: '0 20px', borderRadius: 22, background: '#FFA600', color: '#000', fontWeight: 700 }}>Try again</button>
          </div>
        )}
      </div>
      <div style={{ padding: '10px 12px 14px', borderTop: '1px solid #2a2d38' }}>
        {asked && (
          <div style={{ maxHeight: '32dvh', overflowY: 'auto', marginBottom: 8 }}>
            {found.map((c) => (
              <button key={c.slug} type="button" onClick={() => onPick(c.slug)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, textAlign: 'left', fontSize: 16, borderBottom: '1px solid #2a2d38' }}>
                <span>{flag(c.code)}&nbsp; {c.name}</span><span style={{ fontSize: 12, color: '#8b8e99' }}>{c.country}</span>
              </button>
            ))}
            {!found.length && <p role="status" style={{ padding: '10px 0', fontSize: 14 }}>Nothing listed in &ldquo;{query.trim()}&rdquo; yet. Try another city.</p>}
          </div>
        )}
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search city or country" aria-label="Search city or country" enterKeyHint="search" autoComplete="off" disabled={state !== 'ready'}
          style={{ width: '100%', minHeight: 48, padding: '0 14px', fontSize: 16, color: '#fff', background: 'transparent', border: '1px solid #FFA600', borderRadius: 12 }} />
      </div>
    </div>, document.body);
}
