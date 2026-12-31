// A city with nothing on: the map pulls back to the closest dancing. Only shows things; the data comes in as props.
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import PageHero from '@/components/PageHero';
import EmptyCityNote from '@/components/listing/EmptyCityNote';
import { ATTR, TILE_MAX_NATIVE_ZOOM, TILE_REF_URL, TILE_URL } from '@/modules/home-map/basemapTiles';
import { useCity } from '@/contexts/CityContext';
import { useAuth } from '@/hooks/useAuth';
import { ADD_EVENTS_PATH, START_ORGANISER_PATH } from '@/lib/accountRouting';
import { buildSignInHref } from '@/lib/authRouting';
import type { CityNearby } from '@/lib/cityValidity';
import { flags } from '@/lib/featureFlags';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { CityButton } from './CityButton';
import { NEARBY_HOME, type CityGuess } from './openSavedCity';

export type NearCity = { slug: string; name: string; country: string; lat: number; lng: number; week: number; km: number };
export type NearFestival = { id: string; name: string; city: string; country: string; dates: string; poster: string | null; lat: number | null; lng: number | null; km: number | null };
type Props = {
  city: { slug: string | null; name: string; country: string; lat: number | null; lng: number | null };
  near: NearCity[];
  festivals: NearFestival[];
  cityButton: ReactNode;
  onPickCity: (slug: string) => void;
  onOpenFestival: (id: string) => void;
  onAddEvent: () => void;
  /** Left out when signed in. */
  onCreateProfile?: () => void;
};

const km = (n: number) => `${(n < 100 ? Math.round(n) : Math.round(n / 10) * 10).toLocaleString('en-GB')} km`;
const events = (n: number) => `${n} ${n === 1 ? 'event' : 'events'} this week`;
const HERE_KM = 50;

/** The festival to lift above the cities: nearer than every city with events. */
const closest = (near: NearCity[], festivals: NearFestival[]) => {
  const first = festivals.filter((f) => f.km != null && f.lat != null && f.lng != null).sort((a, b) => a.km - b.km)[0];
  return first && near.length > 0 && first.km < near[0].km ? first : undefined;
};

function PullBackMap({ city, near, top, onPickCity, onOpenFestival }: Pick<Props, 'city' | 'near' | 'onPickCity' | 'onOpenFestival'> & { top?: NearFestival }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = L.map(box.current!, { zoomControl: false, scrollWheelZoom: false, zoomSnap: 0.25 });
    for (const url of [TILE_URL, TILE_REF_URL]) L.tileLayer(url, { maxNativeZoom: TILE_MAX_NATIVE_ZOOM, attribution: ATTR }).addTo(map);
    map.attributionControl.setPrefix(false);
    const you: L.LatLngTuple = [city.lat, city.lng];
    const spots = [
      ...near.map((c) => ({ at: [c.lat, c.lng] as L.LatLngTuple, text: `${c.name} \u00b7 ${km(c.km)}`, colour: '#5FBF7F', tap: () => onPickCity(c.slug) })),
      ...(top ? [{ at: [top.lat, top.lng] as L.LatLngTuple, text: `${top.city} festival \u00b7 ${km(top.km)}`, colour: '#ff3399', tap: () => onOpenFestival(top.id) }] : []),
    ];
    if (spots.length) map.fitBounds(L.latLngBounds([you, ...spots.map((s) => s.at)]), { paddingTopLeft: [34, 68], paddingBottomRight: [34, 58] });
    else map.setView(you, 5);
    const size = map.getSize();
    // Labels open towards the middle, and step down until they no longer cover each other.
    const taken: { x1: number; x2: number; y: number }[] = [];
    const label = (at: L.LatLngTuple, text: string) => {
      const p = map.latLngToContainerPoint(at);
      const left = p.x > size.x / 2;
      const width = text.length * 6.4 + 14;
      const x1 = left ? p.x - 10 - width : p.x + 10;
      let y = p.y;
      const step = at[0] > city.lat && p.y > 120 ? -22 : 22;
      while (taken.some((t) => x1 < t.x2 && x1 + width > t.x1 && Math.abs(y - t.y) < 22)) y += step;
      taken.push({ x1, x2: x1 + width, y });
      return L.divIcon({
        className: '', iconSize: [0, 0],
        html: `<span style="position:absolute;top:${y - p.y - 11}px;${left ? 'right:10px' : 'left:10px'};white-space:nowrap;font:700 11px/16px inherit;padding:3px 7px;border-radius:9px;background:rgba(9,10,15,.92);border:1px solid rgba(255,255,255,.16);color:#fff">${text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</span>`,
      });
    };
    L.circleMarker(you, { radius: 7, color: '#fff', weight: 3, fillOpacity: 0 }).addTo(map);
    L.marker(you, { icon: label(you, `You: ${city.name}`), interactive: false }).addTo(map);
    for (const s of [...spots].sort((a, b) => b.at[0] - a.at[0])) {
      L.polyline([you, s.at], { color: '#FFA600', weight: 2, dashArray: '5 7', opacity: 0.8 }).addTo(map);
      L.circleMarker(s.at, { radius: 6.5, color: '#000', weight: 2, fillColor: s.colour, fillOpacity: 1 }).addTo(map).on('click', s.tap);
      L.marker(s.at, { icon: label(s.at, s.text) }).addTo(map).on('click', s.tap);
    }
    return () => { map.remove(); };
  }, [city, near, top, onPickCity, onOpenFestival]);
  return <div ref={box} data-testid="nearby-map" className="[&_.leaflet-control-attribution]:!text-[8px] [&_.leaflet-control-attribution]:!leading-[10px]" style={{ height: 232, background: '#2c2e33' }} />;
}

function Row({ selected, poster, kicker, kickerClass, name, meta, onClick }: { selected?: boolean; poster?: string | null; kicker: string; kickerClass: string; name: string; meta: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-[10px] rounded-xl border bg-card px-2 py-[7px] text-left ${selected ? 'border-primary' : 'border-border'}`} style={{ minHeight: 56 }}>
      {poster !== undefined && (poster
        ? <img src={poster} alt="" loading="lazy" decoding="async" className="h-[54px] w-[42px] shrink-0 rounded-[7px] object-cover" />
        : <span className="grid h-[54px] w-[42px] shrink-0 place-items-center rounded-[7px] bg-muted text-[9px] font-bold text-muted-foreground">Flyer</span>)}
      <span className="min-w-0 flex-1">
        <span className={`block text-[11px] font-bold ${kickerClass}`}>{kicker}</span>
        <span className="block text-[15px] font-bold leading-tight text-foreground">{name}</span>
        <span className="block text-[12px] text-muted-foreground">{meta}</span>
      </span>
      <span aria-hidden className="shrink-0 text-[20px] text-muted-foreground">&rsaquo;</span>
    </button>
  );
}

export function NearbyView({ city, near, festivals, cityButton, onPickCity, onOpenFestival, onAddEvent, onCreateProfile }: Props) {
  const top = closest(near, festivals);
  const inTown = !!top && top.km < HERE_KM;
  const rest = festivals.filter((f) => f !== top);
  const subtitle = !near.length
    ? (festivals.length ? 'Here are the festivals coming up.' : 'Know a night or a teacher there? Add it or tell us.')
    : inTown
      ? `No weekly events in ${city.name} yet. Here is a festival there, and the closest events.`
      : `Nothing in ${city.name} yet. Here are the closest events and festivals.`;
  return (
    <div className="px-2 pb-6">
      <PageHero emoji="" titleWhite={near.length ? 'Closest bachata to' : 'Nothing yet in'} titleOrange={city.name} subtitle={subtitle} floatingIcons={[]} hideBackground topPadding="pt-4" />
      <div className="relative overflow-hidden rounded-2xl border border-border">
        {city.lat == null || city.lng == null ? <div style={{ height: 60 }} /> : <PullBackMap city={city} near={near} top={inTown ? undefined : top} onPickCity={onPickCity} onOpenFestival={onOpenFestival} />}
        {cityButton}
      </div>
      <div className="mt-2 grid gap-1.5">
        {top && (
          <Row selected poster={top.poster} kickerClass="text-primary" name={top.name} meta={`${top.city} \u00b7 ${top.dates}`} onClick={() => onOpenFestival(top.id)}
            kicker={inTown ? `Festival \u00b7 in ${city.name}` : `Festival \u00b7 closest${top.country === city.country ? `, in ${city.country}` : ''} \u00b7 about ${km(top.km)}`} />
        )}
        {near.map((c) => (
          <Row key={c.slug} kickerClass="text-[#5FBF7F]" kicker={events(c.week)} name={`${c.name}, ${c.country}`} meta={`About ${km(c.km)} from ${city.name}`} onClick={() => onPickCity(c.slug)} />
        ))}
      </div>
      <div className={`mt-3 grid gap-2 ${onCreateProfile ? 'grid-cols-2' : ''}`}>
        <button type="button" onClick={onAddEvent} className="rounded-xl border border-border bg-card px-2 text-[14px] font-bold text-foreground" style={{ minHeight: 46 }}>+ Add an event</button>
        {onCreateProfile && <button type="button" onClick={onCreateProfile} className="rounded-xl bg-primary px-2 text-[14px] font-bold text-black" style={{ minHeight: 46 }}>Create free profile</button>}
      </div>
      <EmptyCityNote cityName={city.name} citySlug={city.slug ?? city.name} text={`Run a night or know a teacher in ${city.name}?`} className="mt-2" />
      {rest.length > 0 && (
        <>
          <h2 className="mb-2 mt-5 px-1 text-[16px] font-bold text-foreground">Festivals coming up</h2>
          <div className="grid gap-1.5">
            {rest.map((f) => (
              <Row key={f.id} poster={f.poster} kickerClass="text-[#ff3399]" kicker={f.dates} name={f.name} meta={f.km == null ? f.city : `${f.city} \u00b7 about ${km(f.km)}`} onClick={() => onOpenFestival(f.id)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const day = (key: string) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** "5 Feb 2027", "5\u20137 Feb 2027" or "31 Dec \u2013 2 Jan 2027". */
export const festivalDates = (start: string, end: string | null) => {
  if (!end || end <= start) return `${day(start)} ${start.slice(0, 4)}`;
  const first = start.slice(0, 7) === end.slice(0, 7) ? `${Number(start.slice(8, 10))}\u2013` : `${day(start)} \u2013 `;
  return `${first}${day(end)} ${end.slice(0, 4)}`;
};

/** city_nearby_v1's answer on the page: a town by its slug, or the visitor's guessed town on "/". */
export function NearbyHome({ data, guess }: { data: CityNearby; guess?: CityGuess }) {
  const navigate = useNavigate();
  const { setCitySlug } = useCity();
  const { user } = useAuth();
  const city = useMemo(() => (guess
    ? { slug: null, name: guess.city, country: guess.country, lat: guess.lat, lng: guess.lng }
    : { slug: data.city!.slug, name: data.city!.name, country: data.city!.country_name ?? '', lat: data.city!.lat, lng: data.city!.lng }), [data, guess]);
  const near = useMemo(() => data.near.filter((c) => c.lat != null && c.lng != null && c.km != null).map((c) => ({
    slug: c.slug, name: c.name, country: c.country_name ?? '', lat: Number(c.lat), lng: Number(c.lng), week: c.events_next_7d ?? 0, km: Number(c.km),
  })), [data]);
  const festivals = useMemo(() => data.festivals.map((f) => ({
    id: f.id, name: f.name, city: f.city_name ?? '', country: f.country_name ?? '', dates: festivalDates(f.start_date, f.end_date),
    poster: f.poster_url && optimizedImageUrl(f.poster_url, 160), lat: f.lat, lng: f.lng, km: f.km,
  })), [data]);
  // The map is drawn again when a handler changes, so they stay the same ones.
  const go = useRef(navigate);
  useEffect(() => { go.current = navigate; });
  const pick = useCallback((slug: string) => { setCitySlug(slug); go.current(`/city/${slug}`); }, [setCitySlug]);
  const openFestival = useCallback((id: string) => go.current(`/festival/${id}`), []);
  const signUp = () => navigate(buildSignInHref(city.slug ? `/city/${city.slug}` : NEARBY_HOME, 'signup'));
  return (
    <NearbyView city={city} near={near} festivals={festivals} onPickCity={pick} onOpenFestival={openFestival}
      cityButton={<CityButton slug={city.slug ?? ''} name={city.name} code={guess ? guess.code : data.city!.country_code ?? ''} />}
      onAddEvent={() => navigate(flags.organiserDoor ? ADD_EVENTS_PATH : START_ORGANISER_PATH)} onCreateProfile={user ? undefined : signUp} />
  );
}
