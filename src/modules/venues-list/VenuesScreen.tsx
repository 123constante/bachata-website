// Public Venues list: the screen only. Everything it shows arrives as props; its own state is what the
// visitor has picked or opened. The picked area and date live in the address, so a reload or Back keeps them.
// Values live in venues.css.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import './venues.css';

// A plain effect on the server, where layout effects warn (same shim as src/components/ScrollToTop.tsx).
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export type VenueArea = 'Central' | 'North' | 'East' | 'West' | 'South' | 'Elsewhere';
/** One event day at a venue. date is the London day it starts (YYYY-MM-DD); time is HH:MM, or null when not set yet. */
export type VenueEventDay = { date: string; time: string | null; name: string };
export type VenueFace = {
  key: string;
  name: string;
  href: string;
  photo: string | null;
  area: VenueArea;
  station: string | null;
  minutes: number | null;
  /** Every event that has not ended, soonest first. Empty = a quiet venue. */
  events: VenueEventDay[];
  /** Weekday names ("Thursday") the venue usually has an event on. */
  usualDays: string[];
};
export type VenueLink = { id: string; title: string; href: string };

export type VenuesScreenProps = {
  state: 'loading' | 'failed' | 'ok' | 'empty';
  city: string;
  /** London has areas; other cities have none. */
  isLondon: boolean;
  /** Today in London, YYYY-MM-DD. */
  today: string;
  venues: VenueFace[];
  tonightHref: string;
  /** The three big directory links, then the small ones under them. */
  cards: VenueLink[];
  links: VenueLink[];
  /** The site's "Tell us" form, shown in place when a city has no venues. */
  listingForm: ReactNode;
  onRetry: () => void;
};

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const AREAS: VenueArea[] = ['Central', 'North', 'East', 'West', 'South', 'Elsewhere'];
const AREA_LABEL: Record<VenueArea, string> = {
  Central: 'Central London', North: 'North London', East: 'East London', West: 'West London', South: 'South London', Elsewhere: 'Other London',
};
const FIRST = 5;
const ABOUT_LONDON = 'Bachata venues across Central, North, East, South and West London, from Vauxhall and Soho to Hammersmith and Hackney.';

// Whole days only: a date key becomes a day number, so no clock or time zone is read here.
const dayNo = (key: string) => { const p = key.slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; };
const dayKey = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
const weekday = (n: number) => WD[new Date(n * 864e5).getUTCDay()];
const shortDate = (n: number) => { const d = new Date(n * 864e5); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const plural = (n: number) => `${n} ${n === 1 ? 'venue' : 'venues'}`;
const minutesOf = (time: string | null) => (time ? +time.slice(0, 2) * 60 + +time.slice(3, 5) : 0);

type Row = { v: VenueFace; e: VenueEventDay; day: number; sort: number };
const bySoon = (a: Row, b: Row) => a.sort - b.sort || b.v.events.length - a.v.events.length || a.v.name.localeCompare(b.v.name);
const byName = (a: VenueFace, b: VenueFace) => a.name.localeCompare(b.name);

/** "5 minutes walk to Vauxhall station". No station: no line. */
function walkLine(v: VenueFace): string | null {
  if (!v.station) return null;
  const s = `${v.station.replace(/\s+station$/i, '')} station`;
  return v.minutes == null ? `Near ${s}` : `${v.minutes} ${v.minutes === 1 ? 'minute' : 'minutes'} walk to ${s}`;
}

const SOLE = 'M6.6 9C4.2 9 3.1 11 3.5 13.6C3.8 15.7 4.6 16.8 4.7 18.6C4.8 20.6 5.7 22 7.2 22C8.7 22 9.6 20.8 9.5 19.2C9.4 17.7 8.7 16.9 9.3 15.4C9.9 13.9 10.8 12.9 10.7 11.4C10.6 9.9 9 9 6.6 9Z';
const TOES: Array<[number, number, number]> = [[9.3, 6.1, 1.75], [6.3, 5.3, 1.2], [4.1, 6.5, 1.05], [2.7, 8.5, 0.9]];
const Foot = () => (
  <g transform="rotate(-9 7 13)">
    <path d={SOLE} />
    {TOES.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} />)}
  </g>
);
/** Two bare footprints in gold. */
const Feet = () => (
  <i className="ic">
    <svg viewBox="0 2 24 20.5" fill="currentColor" aria-hidden="true">
      <Foot />
      <g transform="translate(24 0) scale(-1 1)"><Foot /></g>
    </svg>
  </i>
);

/** The walk line. Its last word and the footprints are one piece that cannot break, so the mark never wraps alone. */
function Walk({ v }: { v: VenueFace }) {
  const w = walkLine(v);
  if (!w) return null;
  const k = w.lastIndexOf(' ');
  return <span className="wk">{w.slice(0, k + 1)}<span className="wl">{w.slice(k + 1)}<Feet /></span></span>;
}

/** How a photo loads: the first two cards at once, the rest when near the screen, a hidden row's not at all. */
type Load = 'eager' | 'lazy' | 'none';
const loadOf = (i: number): Load => (i < 2 ? 'eager' : 'lazy');
function Photo({ src, load = 'lazy', children }: { src: string | null; load?: Load; children?: ReactNode }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="ph">
      {src && !broken && load !== 'none'
        ? <img src={src} alt="" loading={load} decoding="async" onError={() => setBroken(true)} />
        : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5l8-2v18M12 9l8 2v10M2 21h20M7 8v.01M7 12v.01M7 16v.01M16 14v.01M16 17v.01" /></svg>}
      {children}
    </span>
  );
}

/** Card = photo, venue, event, walk line. "tonight" adds the marker on the photo; "next" is the line for a venue that usually has an event that weekday. */
function Card({ v, e, load, tonight, next }: { v: VenueFace; e: VenueEventDay; load: Load; tonight?: boolean; next?: string }) {
  return (
    <Link to={v.href} className="vl-card">
      <Photo src={v.photo} load={load}>
        {tonight && <em className="vl-ton">Tonight{e.time ? <> &middot; from {e.time}</> : null}</em>}
      </Photo>
      <span className="bd">
        <b className="nm">{v.name}</b>
        <span className="ev">{e.name || 'Upcoming event'}</span>
        <Walk v={v} />
        {next && <span className="nx">Next event {next}</span>}
      </span>
    </Link>
  );
}

type WeekProps = { start: number; picked: number | null; onPick: (i: number) => void };
function Week({ start, picked, onPick }: WeekProps) {
  return (
    <div className="vl-week" role="group" aria-label="Pick a date">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const n = start + i;
        const full = weekday(n);
        const cls = `vl-day${i === picked ? ' on' : ''}${i === 0 ? ' td' : ''}`;
        return (
          <button key={i} type="button" className={cls} aria-pressed={i === picked} aria-label={`${i === 0 ? 'Today, ' : ''}${full} ${shortDate(n)}`} onClick={() => onPick(i)}>
            <span className="w">{i === 0 ? 'Today' : full.slice(0, 3)}</span>
            <b>{new Date(n * 864e5).getUTCDate()}</b>
          </button>
        );
      })}
    </div>
  );
}

/** Height of the compact pinned strip: it takes over while the strip in the page is still behind it, so the list head stays in view. */
const PIN_H = 70;
/** The site header, plus the section row that sticks under it on phones when the site shows one (BottomNav). */
const headerHeight = () => (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h'), 10) || 60) + (document.getElementById('app-nav')?.offsetHeight ?? 0);

/** Only the date strip stays at the top while the list scrolls. The page wrapper breaks "sticky", so once the strip
 *  has gone under the site header a compact copy is drawn fixed on <body>; the one in the page keeps its place. */
function PinnedWeek(p: WeekProps) {
  // Where the pinned copy sits, or null while the strip in the page shows.
  const [pinTop, setPinTop] = useState<number | null>(null);
  const pinned = pinTop !== null;
  const mark = useRef<HTMLDivElement | null>(null);
  const inFlow = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // Pinned from the moment the compact copy would cover the strip in the page. Read on scroll (once a frame):
    // on a short phone the strip starts below the fold, and a jump straight past it must still pin.
    let frame = 0;
    const read = () => {
      frame = 0;
      const top = headerHeight();
      if (mark.current) setPinTop(mark.current.getBoundingClientRect().top < top + PIN_H ? top : null);
    };
    const onMove = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', onMove);
    return () => { window.removeEventListener('scroll', onMove); window.removeEventListener('resize', onMove); if (frame) cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => { if (inFlow.current) inFlow.current.inert = pinned; }, [pinned]);
  const pick = (i: number) => {
    p.onPick(i);
    // A date tapped on the pinned strip: bring the top of the new list up under it.
    if (pinned && mark.current) window.scrollBy(0, mark.current.getBoundingClientRect().top - headerHeight() - PIN_H + 1);
  };
  return (
    <>
      <div ref={inFlow} className="vl-pin" aria-hidden={pinned || undefined}><Week {...p} /></div>
      <div ref={mark} className="vl-pin0" />
      {pinned && createPortal(<div className="vl vl-pinned" style={{ top: pinTop }}><Week {...p} onPick={pick} /></div>, document.body)}
    </>
  );
}

// In memory only, for the history entry named by key: Back finds the scroll position, "Show more" and the open
// Quiet venues list as they were; a reload or a new visit starts fresh.
const kept = { key: '', y: 0, more: FIRST, open: false };

export function VenuesScreen(p: VenuesScreenProps) {
  const [params, setParams] = useSearchParams();
  const { key } = useLocation();
  const cameBack = useNavigationType() === 'POP' && kept.key === key;
  const [from] = useState(() => (cameBack ? { ...kept } : { y: 0, more: FIRST, open: false }));
  const [more, setMore] = useState(from.more);
  const [open, setOpen] = useState(from.open);
  const [telling, setTelling] = useState(false);
  // Runs after ScrollToTop's reset, once the rows are there to scroll to; left alone if the visitor has already moved.
  const owedY = useRef(from.y);
  useIsoLayoutEffect(() => {
    if (p.state !== 'ok' || !owedY.current) return;
    if (window.scrollY === 0) window.scrollTo(0, owedY.current);
    owedY.current = 0;
  }, [p.state]);
  useEffect(() => { kept.key = key; kept.more = more; kept.open = open; }, [key, more, open]);
  // A layout effect, so it stops listening in the commit that leaves the page, before ScrollToTop's reset is heard.
  useIsoLayoutEffect(() => {
    // While a position is still owed (rows loading), keep that one, so leaving early does not lose it.
    const save = () => { kept.y = owedY.current || window.scrollY; };
    save();
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);

  const t = dayNo(p.today);
  const askedArea = params.get('area') as VenueArea | null;
  const area = p.isLondon && askedArea && AREAS.includes(askedArea) ? askedArea : null;
  const askedDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? dayNo(params.get('date')!) - t : -1;
  const day = askedDate >= 0 && askedDate < 7 ? askedDate : null;
  const dirty = area !== null || day !== null;

  const change = useCallback((nextArea: VenueArea | null, nextDay: number | null) => {
    const q = new URLSearchParams(params);
    if (nextArea) q.set('area', nextArea); else q.delete('area');
    if (nextDay !== null) q.set('date', dayKey(t + nextDay)); else q.delete('date');
    setParams(q, { replace: true });
    setMore(FIRST);
  }, [params, setParams, t]);

  const where = area ? AREA_LABEL[area] : p.isLondon ? 'All London' : p.city;
  const all = p.venues.filter((v) => !area || v.area === area);
  // One row per venue per event day (two events on one day: the earlier one), soonest first.
  const rows: Row[] = [];
  for (const v of all) {
    const seen = new Set<number>();
    for (const e of v.events) {
      const d = dayNo(e.date);
      if (d < t || seen.has(d)) continue;
      seen.add(d);
      rows.push({ v, e, day: d, sort: d * 1440 + minutesOf(e.time) });
    }
  }
  rows.sort(bySoon);
  const busy = new Set(rows.map((r) => r.v.key));
  const quiet = all.filter((v) => !busy.has(v.key)).sort(byName);
  const dayWord = (d: number) => (d - t <= 0 ? 'Tonight' : d - t === 1 ? 'Tomorrow' : d - t < 7 ? weekday(d) : `${weekday(d).slice(0, 3)} ${shortDate(d)}`);

  const head = (title: string, count: number) => (
    <div className="vl-head">
      <h2>{title} <span>{where}</span></h2>
      <span className="vl-hr">
        {count > 0 && <span className="vl-count">{plural(count)}</span>}
        {dirty && <button type="button" className="vl-clear" onClick={() => change(null, null)}>Clear</button>}
      </span>
    </div>
  );

  let list: ReactNode;
  if (day !== null) {
    // A picked date: every venue with an event that date, then venues that usually have an event that weekday.
    const d = t + day;
    const wd = weekday(d);
    const hit = rows.filter((r) => r.day === d);
    const here = new Set(hit.map((r) => r.v.key));
    const first = new Map<string, Row>();
    for (const r of rows) if (!first.has(r.v.key)) first.set(r.v.key, r);
    const usual = [...first.values()].filter((r) => !here.has(r.v.key) && (weekday(r.day) === wd || r.v.usualDays.includes(wd)));
    list = (
      <>
        {head(day === 0 ? (hit.length ? 'Tonight' : 'Today') : day === 1 ? 'Tomorrow' : wd, hit.length)}
        {hit.length > 0
          ? hit.map((r, i) => <Card key={r.v.key} v={r.v} e={r.e} load={loadOf(i)} tonight={day === 0} />)
          : <p className="vl-none">No venue has an event {day === 0 ? 'today' : `on ${wd.slice(0, 3)} ${shortDate(d)}`}{area ? ` in ${where}` : ''}.</p>}
        {usual.length > 0 && <div className="vl-sub">Usually dances {wd}s</div>}
        {usual.map((r, i) => <Card key={r.v.key} v={r.v} e={r.e} load={loadOf(hit.length + i)} next={`${weekday(r.day).slice(0, 3)} ${shortDate(r.day)}`} />)}
      </>
    );
  } else {
    // Coming up: day headings. Every venue with an event tonight shows; later days show the first few, then "Show more".
    // The rest stay in the page, hidden, so every venue link is there.
    const tonight = rows.filter((r) => r.day === t).length;
    const shown = tonight + more;
    list = (
      <>
        {head('Coming up', busy.size)}
        {rows.map((r, i) => (
          <div key={`${r.v.key}-${r.day}`} hidden={i >= shown} style={i < shown ? { display: 'contents' } : undefined}>
            {(i === 0 || rows[i - 1].day !== r.day) && <h3 className="vl-dh">{dayWord(r.day)}</h3>}
            <Card v={r.v} e={r.e} load={i < shown ? loadOf(i) : 'none'} tonight={r.day === t} />
          </div>
        ))}
        {rows.length > shown && <button type="button" className="vl-more" onClick={() => setMore((m) => m + 10)}>Show more venues</button>}
        {rows.length === 0 && <p className="vl-none">No venue in {where} has an event coming up.</p>}
      </>
    );
  }

  const form = telling && <div className="vl-formbox">{p.listingForm}</div>;
  let body: ReactNode;
  if (p.state === 'loading') {
    body = <div className="vl-skel" role="status"><p>Loading venues&hellip;</p><div /><div /><div /><div /></div>;
  } else if (p.state === 'failed') {
    body = (
      <div className="vl-state" role="alert">
        <p>Couldn&rsquo;t load venues.</p>
        <span>Check your signal, then try again.</span>
        <button type="button" className="vl-btn" onClick={p.onRetry}>Try again</button>
      </div>
    );
  } else if (p.state === 'empty' && p.isLondon) {
    body = (
      <div className="vl-state">
        <p>No venues listed in {p.city} yet.</p>
        <span>Know a venue with bachata events?</span>
        {telling ? form : <button type="button" className="vl-btn" onClick={() => setTelling(true)}>Tell us</button>}
      </div>
    );
  } else if (p.state === 'empty') {
    body = (
      <div className="vl-soon">
        <p className="tg">Coming soon</p>
        <p>No venues listed in {p.city} yet. Run an event or know a venue?</p>
        {telling ? form : <button type="button" className="vl-btn" onClick={() => setTelling(true)}>Tell us</button>}
      </div>
    );
  } else {
    body = (
      <>
        {p.isLondon && (
          <div className="vl-chips" role="group" aria-label="Pick an area">
            {AREAS.map((a) => (
              <button key={a} type="button" className={a === area ? 'vl-chip on' : 'vl-chip'} aria-pressed={a === area} aria-label={AREA_LABEL[a]} onClick={() => change(a === area ? null : a, day)}>
                {AREA_LABEL[a].replace(' London', '')}
              </button>
            ))}
          </div>
        )}
        <PinnedWeek start={t} picked={day} onPick={(i) => change(area, i === day ? null : i)} />
        {list}
        {quiet.length > 0 && (
          <button type="button" className="vl-fold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span>Quiet venues{area ? ` in ${where}` : ''}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        )}
        {quiet.length > 0 && (
          <div className="vl-list" hidden={!open}>
            {quiet.map((v) => (
              <Link key={v.key} to={v.href} className="vl-row q">
                <Photo src={v.photo} load={open ? 'lazy' : 'none'} />
                <span className="x"><b className="nm">{v.name}</b><Walk v={v} /></span>
              </Link>
            ))}
          </div>
        )}
        {p.isLondon && <p className="vl-about">{ABOUT_LONDON}</p>}
      </>
    );
  }

  return (
    <GlobalLayout showSubheader={false} showGradientBg={false} breadcrumbs={buildBreadcrumbs('venues')}>
      <div className="vl vl-page">
        <main className="vl-wrap">
          <nav className="vl-bc" aria-label="Breadcrumb">
            <Link to="/" aria-label="Home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6" /></svg></Link>
            <i aria-hidden="true">&rsaquo;</i>
            <span aria-current="page">Venues</span>
          </nav>
          <header className="vl-hero">
            <div className="vl-med" aria-hidden="true"><span>&#127963;&#65039;</span></div>
            <span className="vl-ic" style={{ left: '4%', top: 16 }} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg></span>
            <span className="vl-ic" style={{ right: '5%', top: 10 }} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg></span>
            <h1 className="vl-h1">Bachata venues in <b>{p.city}</b></h1>
            <p className="vl-subt">
              {p.isLondon ? 'Tap your area, or see ' : 'See '}
              <Link to={p.tonightHref}>what&rsquo;s on tonight</Link>
              {p.isLondon ? '.' : ` in ${p.city}.`}
            </p>
          </header>
          {body}
          {p.cards.length > 0 && (
            <nav className="vl-strip" aria-label="Other directories">
              {p.cards.map((c) => <Link key={c.id} to={c.href} aria-label={`Open the ${c.title} directory`}>{c.title} <em aria-hidden="true">&rsaquo;</em></Link>)}
            </nav>
          )}
          {p.links.length > 0 && (
            <div className="vl-small">
              {p.links.map((c, i) => <span key={c.id} style={{ display: 'contents' }}>{i > 0 && <i />}<Link to={c.href}>{c.title}</Link></span>)}
            </div>
          )}
        </main>
      </div>
    </GlobalLayout>
  );
}
