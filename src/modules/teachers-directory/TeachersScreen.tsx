// Public Teachers list: the screen only. Everything it shows arrives as props; its state is what the
// visitor has typed, picked or opened. Values live in teachers.css.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import './teachers.css';

export type TeacherFace = { key: string; name: string; photo: string | null; styles: string[]; href: string };
export type OtherTeacher = { key: string; name: string; photo: string | null; city: string; href: string };
export type DirectoryCard = { id: string; title: string; blurb: string; href: string; faces: { key: string; name: string; photo: string | null }[] };
export type CityChoice = { slug: string; name: string };

export type TeachersScreenProps = {
  /** ok: the city's list. notlive: the asked city has no list, so another city's shows. empty: the asked city has nobody. */
  state: 'loading' | 'failed' | 'ok' | 'notlive' | 'empty';
  /** The city whose teachers are listed (the headline). */
  city: string;
  /** The city the visitor asked for, when it is not the listed one. */
  requestedCity?: string;
  /** Fullest profiles first: the order is decided by the data. */
  teachers: TeacherFace[];
  otherTeachers: OtherTeacher[];
  otherFailed?: boolean;
  cities: CityChoice[];
  cards: DirectoryCard[];
  styleOrder: string[];
  joinHref: string;
  addStylesHref: string;
  classesHref: string;
  listingForm: ReactNode;
  onPickCity: (slug: string) => void;
  onRetry: () => void;
  onRetryOther: () => void;
};

const ICONS: Array<[string, string, string]> = [['8%', '12%', '\u2726'], ['20%', '46%', '\u2606'], ['74%', '18%', '\u266B'], ['86%', '56%', '\u2726']];
const TWINKLES: Array<[string, string, string]> = [['24%', '18px', '\u2726'], ['70%', '10px', '\u2726'], ['16%', '70px', '\u2727'], ['78%', '64px', '\u2727']];

const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const andList = (a: ReactNode[]) => a.map((x, i) => (
  <span key={i}>{i === 0 ? '' : i === a.length - 1 ? ' and ' : ', '}{x}</span>
));

function Face({ name, photo }: { name: string; photo: string | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="cm-ph" aria-hidden="true">
      {(name.trim().charAt(0) || '?').toUpperCase()}
      {photo && !broken && <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />}
    </span>
  );
}

function Cell({ name, photo, city, onOpen }: { name: string; photo: string | null; city?: string; onOpen: () => void }) {
  return (
    <button type="button" className="cm-card is-visible" onClick={onOpen}>
      <Face name={name} photo={photo} />
      <span className="cm-nm">{name}</span>
      {city && <span className="cm-rl">{city}</span>}
    </button>
  );
}

/** The city word rolls once through the other cities we list and comes back. Never under reduced motion. */
function CityWord({ city, others }: { city: string; others: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const played = useRef(false);
  const names = others.filter((c) => c !== city).slice(0, 3).join('|');
  useLayoutEffect(() => { if (ref.current) ref.current.textContent = city; }, [city]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.animate || !names || played.current || reducedMotion()) return;
    const roll = [...names.split('|'), city];
    let i = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      if (stopped) return;
      played.current = true;
      const w0 = el.offsetWidth;
      const out = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-40%)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      out.onfinish = () => {
        if (stopped) return;
        el.textContent = roll[i++];
        const w1 = el.offsetWidth;
        out.cancel();
        el.animate([{ width: `${w0}px` }, { width: `${w1}px` }], { duration: 260, easing: 'ease' });
        el.animate([{ opacity: 0, transform: 'translateY(40%)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' });
        if (i < roll.length) timer = setTimeout(next, 1150);
      };
    };
    timer = setTimeout(next, 900);
    return () => { stopped = true; clearTimeout(timer); el.textContent = city; };
  }, [city, names]);
  return <span className="s5b-cw" ref={ref} />;
}

/** The directory pills. They turn on by themselves until the visitor touches, scrolls or focuses them. */
function Pills({ cards }: { cards: DirectoryCard[] }) {
  const car = useRef<HTMLDivElement>(null);
  const stopped = useRef(false);
  const [on, setOn] = useState(0);
  useEffect(() => {
    const el = car.current;
    if (!el || cards.length < 2 || reducedMotion()) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (stopped.current) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>('.s2-i'));
      const cur = Math.max(0, items.findIndex((x) => x.classList.contains('cur')));
      const nx = (cur + 1) % items.length;
      el.scrollTo?.({ left: nx ? items[nx].offsetLeft - items[0].offsetLeft : 0, behavior: 'smooth' });
      timer = setTimeout(step, 2600);
    };
    const stop = () => { stopped.current = true; clearTimeout(timer); };
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'focusin'] as const;
    events.forEach((e) => el.addEventListener(e, stop, { passive: true }));
    timer = setTimeout(step, 1600);
    return () => { clearTimeout(timer); events.forEach((e) => el.removeEventListener(e, stop)); };
  }, [cards.length]);

  const onScroll = () => {
    const el = car.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setOn(max > 0 ? Math.round((el.scrollLeft / max) * (cards.length - 1)) : 0);
  };

  return (
    <>
      <div className="cm-car" ref={car} onScroll={onScroll}>
        {cards.map((c, i) => (
          <Link key={c.id} to={c.href} className={i === on ? 's2-i s2-pill cur' : 's2-i s2-pill'} aria-label={`Open the ${c.title} directory`}>
            <span className="s2-sm">{c.faces.slice(0, 3).map((f) => <Face key={f.key} name={f.name} photo={f.photo} />)}</span>
            <span className="s2-tx"><b>{c.title}</b><small>{c.blurb}</small></span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </Link>
        ))}
      </div>
      <div className="cm-dots" aria-hidden="true">
        {cards.map((c, i) => <i key={c.id} className={i === on ? 'on' : undefined} />)}
      </div>
    </>
  );
}

const Magnifier = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>;

/** The one bar along the bottom: style buttons on the left, Search on its own end. */
function FindBar({ styles, style, query, onStyle, onQuery }: {
  styles: string[]; style: string | null; query: string; onStyle: (s: string | null) => void; onQuery: (q: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [small, setSmall] = useState(() => window.scrollY > 24);
  const row = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const wide = useRef(0);
  const wasSmall = useRef(small);

  useEffect(() => {
    const onScroll = () => setSmall(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keeps the box above the phone keyboard and the style row clear of Search.
  const place = (move: boolean) => {
    const r = row.current;
    if (!r) return;
    const d = dock.current;
    const v = window.visualViewport;
    r.classList.remove('move');
    r.style.bottom = '';
    r.style.right = '';
    if (d) {
      if (v) d.style.bottom = `${Math.max(0, window.innerHeight - v.height - v.offsetTop) + 14}px`;
      r.style.bottom = `${(parseFloat(d.style.bottom) || 14) + 65}px`;
      return;
    }
    const f = fab.current;
    if (!f) return;
    const plain = f.tagName === 'BUTTON';
    const shrunk = plain && f.classList.contains('small');
    if (plain && !shrunk && !move) wide.current = f.offsetWidth;
    // The pill shrinks first, then the row grows into the room; when it grows back the row steps aside at once.
    if (move && shrunk) r.classList.add('move');
    r.style.right = `${14 + (plain ? (shrunk ? 56 : wide.current || 128) : f.offsetWidth) + 14}px`;
  };

  useLayoutEffect(() => {
    place(wasSmall.current !== small);
    wasSmall.current = small;
  });
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const on = () => place(false);
    v.addEventListener('resize', on);
    v.addEventListener('scroll', on);
    return () => { v.removeEventListener('resize', on); v.removeEventListener('scroll', on); };
  });

  useEffect(() => {
    if (!open) return;
    const q = input.current;
    if (q) { q.focus({ preventScroll: true }); q.setSelectionRange(q.value.length, q.value.length); }
    const grid = document.querySelector('.tcd .cm-grid');
    if (grid && grid.getBoundingClientRect().top > window.innerHeight * 0.4) grid.scrollIntoView({ block: 'start' });
  }, [open]);

  return (
    <>
      <div className={open ? 'tc-bar up' : 'tc-bar'}>
        <div className="tc-chips" ref={row}>
          <button type="button" className={style ? 'tc-chip' : 'tc-chip on'} onClick={() => onStyle(null)}>All styles</button>
          {styles.map((s) => (
            <button key={s} type="button" className={style === s ? 'tc-chip on' : 'tc-chip'} onClick={() => onStyle(s)}>{s}</button>
          ))}
        </div>
      </div>
      {open ? (
        <div className="sb sb-dock in" role="search" ref={dock}>
          <Magnifier />
          <input id="q" ref={input} placeholder="Search by name" aria-label="Search by name" enterKeyHint="done" autoComplete="off" value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setOpen(false); }} />
          {query && (
            <button type="button" className="tc-x" aria-label="Clear" onClick={() => { onQuery(''); input.current?.focus({ preventScroll: true }); }}>&times;</button>
          )}
          <button type="button" className="sb-done" onClick={() => setOpen(false)}>Done</button>
        </div>
      ) : query ? (
        <div className="sb sb-fab sb-typed" ref={(el) => { fab.current = el; }}>
          <button type="button" aria-label={`Search by name, now: ${query}`} onClick={() => setOpen(true)}><Magnifier /><span className="sb-w">{query}</span></button>
          <button type="button" aria-label="Clear search" onClick={() => onQuery('')}>&times;</button>
        </div>
      ) : (
        <button type="button" className={small ? 'sb sb-fab small' : 'sb sb-fab'} aria-label="Search by name" ref={(el) => { fab.current = el; }} onClick={() => setOpen(true)}>
          <Magnifier /><span className="sb-word">Search</span>
        </button>
      )}
    </>
  );
}

export function TeachersScreen(p: TeachersScreenProps) {
  const navigate = useNavigate();
  const [style, setStyle] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(false);

  useEffect(() => { setStyle(null); setQuery(''); setForm(false); }, [p.city, p.requestedCity]);

  const match = (name: string, styles: string[]) => (!style || styles.includes(style)) && (!query || name.toLowerCase().includes(query.toLowerCase()));
  const listed = p.state === 'ok';
  const shown = p.teachers.filter((t) => match(t.name, t.styles));
  const others = p.otherTeachers.filter((t) => match(t.name, []));
  const styles = p.styleOrder.filter((s) => p.teachers.some((t) => t.styles.includes(s)));
  const canSearch = listed && !sheet;
  const asked = p.requestedCity ?? p.city;

  const toss = (cap: HTMLButtonElement) => {
    cap.classList.remove('toss');
    cap.closest('.cm-hero')?.classList.remove('enter');
    void cap.offsetWidth;
    cap.classList.add('toss');
  };

  const grid = (list: TeacherFace[]) => {
    if (!list.length) return null;
    const cells: ReactNode[] = list.map((t) => <Cell key={t.key} name={t.name} photo={t.photo} onOpen={() => navigate(t.href)} />);
    cells.splice(Math.min(3, cells.length), 0, (
      <Link key="you" to={p.joinHref} className="cm-card is-visible s1-you">
        <span className="cm-ph" aria-hidden="true">+</span><span className="cm-nm">You?</span><span className="cm-rl">Join free</span>
      </Link>
    ));
    return <div className="cm-grid">{cells}</div>;
  };

  const nobody = (
    <div className="cm-empty">
      <p>No teachers listed in {asked} yet. Know one?</p>
      {form ? p.listingForm : <button type="button" className="cm-btn cm-btn-or" style={{ width: '100%' }} onClick={() => setForm(true)}>Tell us</button>}
    </div>
  );

  // Questions and answers only from what is on the page; a question with no honest answer is not drawn.
  const qa: Array<[string, ReactNode]> = [];
  const name = (t: TeacherFace) => <Link to={t.href}>{t.name}</Link>;
  if (listed) {
    const first = p.teachers.slice(0, 6).map(name);
    const n = p.teachers.length;
    if (n) {
      qa.push([`Who teaches bachata in ${p.city}?`,
        n === 1 ? <>{first[0]} is listed as a teacher in {p.city}.</>
          : n <= 6 ? <>{n} teachers are listed in {p.city}: {andList(first)}.</>
            : <>{n} teachers are listed in {p.city}, among them {andList(first)}. Every one is shown above.</>]);
    }
    styles.map((s) => ({ s, who: p.teachers.filter((t) => t.styles.includes(s)) }))
      .sort((a, b) => b.who.length - a.who.length)
      .slice(0, 3)
      .forEach(({ s, who }) => qa.push([`Who teaches ${s} in ${p.city}?`, (
        <>{who.length === 1 ? `One teacher in ${p.city} has added ${s}: ` : `${who.length} teachers in ${p.city} have added ${s}: `}{andList(who.map(name))}.</>
      )]));
    const elsewhere: ReactNode[] = [
      ...p.cities.filter((c) => c.name !== p.city).map((c) => <a href="#" onClick={(e) => { e.preventDefault(); p.onPickCity(c.slug); }}>{c.name}</a>),
      ...Array.from(new Set(p.otherTeachers.map((t) => t.city))).sort(),
    ];
    if (elsewhere.length) qa.push(['Where else can I find bachata teachers?', <>We also list teachers in {andList(elsewhere)}.</>]);
    qa.push(['I teach. How do I get listed?', <>Sign in, open your teacher profile and pick your styles. <Link className="go" to={p.addStylesHref}>Add your styles</Link></>]);
  }

  let body: ReactNode;
  if (p.state === 'loading') {
    body = (
      <div className="cm-grid cm-skel" aria-busy="true" aria-label="Loading the teachers">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="cm-card"><span className="cm-ph" /><span className="cm-bar" /></div>)}
      </div>
    );
  } else if (p.state === 'failed') {
    body = (
      <div className="cm-empty" role="alert">
        <p>We could not load the teachers.</p>
        <button type="button" className="cm-btn cm-btn-or" onClick={p.onRetry}>Try again</button>
      </div>
    );
  } else if (p.state === 'notlive') {
    body = <>{nobody}<p className="tc-note" style={{ margin: '12px 0 0' }}>Showing teachers in {p.city} instead.</p>{grid(p.teachers)}</>;
  } else if (p.state === 'empty') {
    body = <>{nobody}<button type="button" className="tc-chip" style={{ display: 'block', margin: '12px auto 0' }} onClick={() => setSheet(true)}>See another city</button></>;
  } else {
    body = (
      <>
        {style && <p className="tc-note">Teachers who added {style}.</p>}
        {grid(shown)}
        {!shown.length && (
          <div className="cm-empty">
            <p>{query ? <>No {p.city} teacher called &ldquo;{query}&rdquo;.</> : <>No {p.city} teacher has added that yet.</>}</p>
            <button type="button" className="cm-btn cm-btn-or" onClick={() => { setStyle(null); setQuery(''); }}>Show all teachers</button>
          </div>
        )}
        {(p.otherFailed || others.length > 0) && (
          <>
            <div className="tc-sep" />
            <div className="tc-hrow"><h2 className="tc-h2">Other cities</h2></div>
            {p.otherFailed ? (
              <div className="cm-empty">
                <p>Could not load teachers in other cities.</p>
                <button type="button" className="cm-btn cm-btn-or" onClick={p.onRetryOther}>Try again</button>
              </div>
            ) : (
              <div className="tc-strip">{others.map((t) => <Cell key={t.key} name={t.name} photo={t.photo} city={t.city} onOpen={() => navigate(t.href)} />)}</div>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <GlobalLayout showSubheader={false} gradientPalette="dj" breadcrumbs={buildBreadcrumbs('teachers')}>
      <div className="cm-page tcd">
        <main className={canSearch ? 'cm-wrap has-fab' : 'cm-wrap'}>
          <div className="cm-hero enter">
            {ICONS.map(([l, t, g]) => <span key={l + t} className="cm-ic" style={{ left: l, top: t }} aria-hidden="true">{g}</span>)}
            <div className="cm-ballwrap">
              <button type="button" className="tc-cap" aria-label="Toss the cap" onClick={(e) => toss(e.currentTarget)}>&#127891;</button>
              {TWINKLES.map(([l, t, g]) => <span key={l + t} className="cm-tw" style={{ left: l, top: t }} aria-hidden="true">{g}</span>)}
            </div>
            <h1 className="cm-h1">Find<br /><b>Teachers</b></h1>
            <button type="button" className="s5-in" aria-label={`Teachers in ${p.city}. Change city`} onClick={() => setSheet(true)}>
              <span>in <CityWord city={p.city} others={p.cities.map((c) => c.name)} /></span>
              <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></i>
            </button>
            <p className="cm-subt">See who teaches bachata, and pick yours.</p>
          </div>

          <div className="tc-promo first">
            {p.state !== 'failed' && (
              <div className="cm-strip s2">{p.state !== 'loading' && p.cards.length > 0 && <Pills cards={p.cards} />}</div>
            )}
          </div>
          {body}

          {qa.length > 0 && (
            <section className="s6" aria-label="Questions and answers">
              <div className="tc-sep" />
              <div className="tc-hrow"><h2 className="tc-h2">Questions</h2></div>
              <dl>{qa.map(([q, a]) => <div key={q} style={{ display: 'contents' }}><dt>{q}</dt><dd className="s6-a">{a}</dd></div>)}</dl>
            </section>
          )}

          <div className="tc-foot">
            <button type="button" onClick={() => navigate(p.addStylesHref)}>Do you teach? <b>Add your styles</b></button>
            <div className="tc-small"><button type="button" onClick={() => navigate(p.classesHref)}>Find classes in {p.city}</button></div>
          </div>
          {canSearch && <FindBar styles={styles} style={style} query={query} onStyle={setStyle} onQuery={setQuery} />}
        </main>
        {sheet && (
          <div className="tc-shade" onClick={(e) => { if (e.target === e.currentTarget) setSheet(false); }}>
            <div className="tc-sheet">
              <h3>Choose a city</h3>
              <p className="tc-note">Teacher directories we list. More cities are on the way.</p>
              {p.cities.map((c) => (
                <button key={c.slug} type="button" className={c.name === p.city ? 'tc-row on' : 'tc-row'} onClick={() => { setSheet(false); p.onPickCity(c.slug); }}>
                  {c.name === p.city && <>&#10003;&nbsp; </>}{c.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </GlobalLayout>
  );
}
