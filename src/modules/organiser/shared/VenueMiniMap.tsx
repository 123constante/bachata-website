import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ATTR, TILE_MAX_NATIVE_ZOOM, TILE_URL } from '@/modules/home-map/basemapTiles';
import { MapDisposer } from '@/lib/leaflet-safety';
import { needsRecentre } from './recentre';

interface Props { lat: number; lng: number; onMove: (lat: number, lng: number) => void; busy?: boolean }

const PIN_HTML = '<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--gold-fg);border:2px solid var(--fg);box-sizing:border-box"></span>';

/** Small map with one draggable pin. Loaded lazily so Leaflet stays out of the organiser first load. */
export default function VenueMiniMap({ lat, lng, onMove, busy = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!host.current) return;
    const map = L.map(host.current, { center: [lat, lng], zoom: 16, scrollWheelZoom: false, dragging: false, touchZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, zoomControl: false });
    mapRef.current = map;
    const disposer = new MapDisposer(mapRef);
    L.tileLayer(TILE_URL, { attribution: ATTR, maxNativeZoom: TILE_MAX_NATIVE_ZOOM, maxZoom: 19 }).addTo(map);
    const marker = L.marker([lat, lng], {
      draggable: true,
      keyboard: false,
      icon: L.divIcon({ html: PIN_HTML, className: '', iconSize: [22, 22], iconAnchor: [11, 22] }),
    }).addTo(map);
    markerRef.current = marker;
    marker.on('dragend', () => {
      const p = marker.getLatLng();
      onMoveRef.current(Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6);
    });
    disposer.safeTimeout((m) => m.invalidateSize(), 0);
    return () => { disposer.dispose(); map.remove(); mapRef.current = null; markerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map is built once; later pin changes are handled below
  }, []);

  // No pin moves while a save is in flight (a pin moved then would be dropped on success).
  useEffect(() => {
    const m = markerRef.current;
    if (!m) return;
    if (busy) m.dragging?.disable(); else m.dragging?.enable();
  }, [busy]);

  // A new place (not a drag: 6-dp rounding after a drag stays inside the 1e-6 tolerance) re-centres the map and pin.
  useEffect(() => {
    const m = markerRef.current; const map = mapRef.current;
    if (!m || !map) return;
    const cur = m.getLatLng();
    if (needsRecentre(cur, lat, lng)) { m.setLatLng([lat, lng]); map.setView([lat, lng]); }
  }, [lat, lng]);

  return <div ref={host} role="img" aria-label="Map showing the venue pin" data-testid="venue-add-map" style={{ height: 120, width: '100%', borderRadius: 8, overflow: 'hidden', background: 'var(--card2)' }} />;
}
