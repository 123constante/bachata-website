// Public Dancers list: the screen only. Everything it shows arrives as props; its state is what the
// visitor has typed, picked or opened. Look comes from community.css + teachers.css, extras in dancers.css.
import { Fragment, useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { shareLink } from '@/modules/person-page/frame/share';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import '@/modules/community-page/community.css';
import '@/modules/teachers-directory/teachers.css';
import './dancers.css';

export type Role = 'Lead' | 'Follow' | 'Both';
export type Dancer = {
  key: string; name: string; photo: string | null; href: string; role: Role | null;
  styles: string[]; languages: string[]; isNew: boolean; tonight: boolean; festival: boolean;
};
export type OtherDancer = { key: string; name: string; photo: string | null; city: string; href: string };

export type DancersScreenProps = {
  state: 'loading' | 'failed' | 'ok' | 'empty';
  city: string;
  /** count = dancers listed there. */
  cities: Array<{ slug: string; name: string; count: number }>;
  /** Newest first. Teachers and DJs are already left out. */
  dancers: Dancer[];
  others: OtherDancer[];
  /** The next festival somebody listed is going to. */
  festival: string | null;
  signedIn: boolean;
  /** Signed out: how many are going, as numbers only. No names, photos or ids. */
  counts: { tonight: number; festival: number };
  /** "Not on this page yet" card or "You are on this page" line; none for teachers and DJs. */
  mine?: ReactNode;
  cards: Array<{ id: string; title: string; href: string }>;
  joinHref: string;
  /** Sign-up from a gate, and where it comes back to. */
  gateHrefs: { partner: string; plans: string };
  /** Any sign-up link tapped: the page remembers where to come back to. */
  onJoin?: (from: 'page' | 'partner' | 'plans') => void;
  onOpenDancer?: (key: string) => void;
  partnerHref: string;
  inviteUrl: string;
  /** Which tab, sheet or name search is already on. */
  start?: { group?: Group; query?: string; sheet?: SheetName; open?: string };
  onPickCity: (slug: string) => void;
  onRetry: () => void;
};

export type Group = 'role' | 'style' | 'language' | 'plans';
export type SheetName = 'city' | 'invite-tonight' | 'invite-fest' | 'invite-partner';

type Shelf = { title: string; list: Dancer[]; locked?: { count: number; sheet: SheetName } };
const GROUPS: Array<[Group, string]> = [['role', 'Role'], ['style', 'Style'], ['language', 'Language'], ['plans', 'Plans']];
/** A night or festival gets its own row only from this many people. */
const MIN_GOING = 3;
/** A longer row ends in "See all", which opens it as a grid. */
const ROW_MAX = 12;
/** Tab, name and opened row come back on Back; another city starts fresh. */
const MEMORY = 'dancers-view';
type View = { city: string; group: Group; query: string; open: string[] };
const recall = (city: string): View | null => {
  try { const v = JSON.parse(sessionStorage.getItem(MEMORY) ?? 'null') as View | null; return v?.city === city ? v : null; } catch { return null; }
};
/** Biggest first, so one-off values end up last. */
const bySize = (all: string[]) => uniq(all).sort((a, b) => all.filter((x) => x === b).length - all.filter((x) => x === a).length);

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const onScreenLayer = (children: ReactNode) => createPortal(<div className="tcd cm-page tc-layer">{children}</div>, document.body);
const uniq = (a: string[]) => [...new Set(a)].sort();

function Cell({ name, photo, city, isNew, href, onOpen }: { name: string; photo: string | null; city?: string; isNew?: boolean; href: string; onOpen?: () => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <Link to={href} className="cm-card is-visible" onClick={onOpen}>
      <span className="cm-ph" aria-hidden="true">
        {photo && !broken ? <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : name.charAt(0).toUpperCase()}
      </span>
      <span className="cm-nm">{name}</span>
      {isNew && <span className="dn-new">New</span>}
      {city && <span className="cm-rl">{city}</span>}
    </Link>
  );
}

export function DancersScreen(p: DancersScreenProps) {
  const [group, setGroup] = useState<Group>(() => p.start?.group ?? recall(p.city)?.group ?? 'role');
  const [query, setQuery] = useState(() => p.start?.query ?? recall(p.city)?.query ?? '');
  const [open, setOpen] = useState<string[]>(() => (p.start?.open ? [p.start.open] : recall(p.city)?.open ?? []));
  useEffect(() => {
    if (p.state === 'loading') return; // the city is not settled yet: keep what is stored
    try { sessionStorage.setItem(MEMORY, JSON.stringify({ city: p.city, group, query, open })); } catch { /* private mode: nothing kept */ }
  }, [p.state, p.city, group, query, open]);
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<SheetName | null>(p.start?.sheet ?? null);
  const [copied, setCopied] = useState(false);

  const listed = p.state === 'ok';
  const named = (n: string) => !query || fold(n).includes(fold(query.trim()));
  const base = p.dancers.filter((d) => named(d.name));
  const others = p.others.filter((d) => named(d.name));
  // Nothing is filtered out: each tab only sorts the same people into rows.
  const by = (title: string, test: (d: Dancer) => boolean): Shelf => ({ title, list: base.filter(test) });
  const plans = (): Shelf[] => {
    const rows: Shelf[] = [];
    const own: Array<(d: Dancer) => boolean> = [];
    const row = (title: string, test: (d: Dancer) => boolean, count: number, gate: SheetName) => {
      if (p.signedIn) {
        const going = by(title, test);
        if (going.list.length >= MIN_GOING) { rows.push(going); own.push(test); }
      } else if (count >= MIN_GOING && !query) {
        rows.push({ title, list: [], locked: { count, sheet: gate } });
      }
    };
    row('Out tonight', (d) => d.tonight, p.counts.tonight, 'invite-tonight');
    if (p.festival) row(`Going to ${p.festival}`, (d) => d.festival, p.counts.festival, 'invite-fest');
    rows.push(by(own.length ? 'Everyone else' : 'All dancers', (d) => !own.some((test) => test(d))));
    return rows;
  };
  const shelves: Shelf[] = (group === 'role'
    ? [by('Leads', (d) => d.role === 'Lead'), by('Follows', (d) => d.role === 'Follow'), by('Lead and follow', (d) => d.role === 'Both'), by('Role not said yet', (d) => !d.role)]
    : group === 'style'
      ? [...bySize(p.dancers.flatMap((d) => d.styles)).map((x) => by(x, (d) => d.styles.includes(x))), by('Style not said yet', (d) => !d.styles.length)]
      : group === 'language'
        ? [...bySize(p.dancers.flatMap((d) => d.languages)).map((x) => by(x, (d) => d.languages.includes(x))), by('Language not said yet', (d) => !d.languages.length)]
        : plans()
  ).filter((x) => x.locked || x.list.length);

  const join = !p.signedIn && !query && (
    <Link to={p.joinHref} className="cm-card is-visible s1-you" onClick={() => p.onJoin?.('page')}>
      <span className="cm-ph" aria-hidden="true">+</span><span className="cm-nm">You?</span><span className="cm-rl">Join free</span>
    </Link>
  );
  const partnerInner = (
    <><span><b>Find a dance partner</b><small>See who is looking</small></span><em aria-hidden="true">&rsaquo;</em></>
  );
  const partner = !query && (p.signedIn
    ? <Link className="dn-partner" to={p.partnerHref}>{partnerInner}</Link>
    : <button type="button" className="dn-partner" onClick={() => setSheet('invite-partner')}>{partnerInner}</button>);

  const shelf = (x: Shelf, first: boolean) => (
    <section className="dn-shelf" aria-label={x.title}>
      <div className="tc-hrow"><h2 className="tc-h2"><b>{x.title}</b> &middot; {x.locked ? x.locked.count : x.list.length}</h2></div>
      {x.locked ? (
        <div className="dn-lock">
          <div className="dn-blank" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} />)}</div>
          <button type="button" className="cm-btn cm-btn-or" onClick={() => setSheet(x.locked!.sheet)}>Make a free profile to see</button>
        </div>
      ) : (
        <div className={open.includes(group + x.title) ? 'cm-grid' : 'tc-strip'}>
          {(open.includes(group + x.title) ? x.list : x.list.slice(0, ROW_MAX)).map((d, i) => (
            <Fragment key={d.key}>
              {first && i === 3 && join}
              <Cell name={d.name} photo={d.photo} isNew={d.isNew} href={d.href} onOpen={() => p.onOpenDancer?.(d.key)} />
            </Fragment>
          ))}
          {first && x.list.length <= 3 && join}
          {x.list.length > ROW_MAX && !open.includes(group + x.title) && (
            <button type="button" className="cm-card is-visible dn-all" onClick={() => setOpen([...open, group + x.title])}>
              <span className="cm-ph" aria-hidden="true">&rsaquo;</span><span className="cm-nm">See all {x.list.length}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );

  const otherCities = others.length > 0 && (
    <>
      <div className="tc-sep" />
      <div className="tc-hrow"><h2 className="tc-h2">Other cities</h2></div>
      <div className="tc-strip">{others.map((d) => <Cell key={d.key} name={d.name} photo={d.photo} city={d.city} href={d.href} onOpen={() => p.onOpenDancer?.(d.key)} />)}</div>
    </>
  );

  let body: ReactNode;
  if (p.state === 'loading') {
    body = (
      <div className="cm-grid cm-skel" aria-busy="true" aria-label="Loading the dancers">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="cm-card"><span className="cm-ph" /><span className="cm-bar" /></div>)}
      </div>
    );
  } else if (p.state === 'failed') {
    body = (
      <div className="cm-empty" role="alert">
        <p>We could not load the dancers.</p>
        <button type="button" className="cm-btn cm-btn-or" onClick={p.onRetry}>Try again</button>
      </div>
    );
  } else if (p.state === 'empty') {
    body = (
      <>
        <div className="cm-empty">
          <p>No dancers listed in {p.city} yet. Be the first.</p>
          {!p.signedIn && <Link className="cm-btn cm-btn-or" to={p.joinHref} onClick={() => p.onJoin?.('page')}>Create your free profile</Link>}
        </div>
        {otherCities}
      </>
    );
  } else {
    body = (
      <>
        <div className="dn-tabs" role="group" aria-label="Sort the dancers by">
          {GROUPS.map(([g, label]) => <button key={g} type="button" className={group === g ? 'on' : ''} aria-pressed={group === g} onClick={() => setGroup(g)}>{label}</button>)}
        </div>
        {shelves.map((x, i) => (
          <Fragment key={group + x.title}>
            {shelf(x, i === 0)}
            {i === Math.min(1, shelves.length - 1) && partner}
          </Fragment>
        ))}
        {!base.length && (
          <div className="cm-empty">
            <p>No dancers in {p.city} match &ldquo;{query}&rdquo;.</p>
            <button type="button" className="cm-btn cm-btn-or" onClick={() => setQuery('')}>Show everyone</button>
          </div>
        )}
        {otherCities}
      </>
    );
  }

  const share = `Join me on Bachata Calendar ${p.inviteUrl}`;
  // A phone offers its own share sheet (WhatsApp is in it); anywhere else the link opens WhatsApp.
  const onShare = async (e: MouseEvent) => {
    if (typeof navigator.share !== 'function') return;
    e.preventDefault();
    if ((await shareLink('Bachata Calendar', p.inviteUrl, 'Join me on Bachata Calendar')) === 'copied') setCopied(true);
  };
  const onCopy = async () => {
    try { await navigator.clipboard.writeText(share); setCopied(true); } catch { setCopied(false); }
  };
  const invite = (
    <section className="dn-invite" aria-labelledby="dn-invite-title">
      <h2 id="dn-invite-title">Bring a dance friend</h2>
      <p>Send them the link to make their free profile.</p>
      <div>
        <a className="cm-btn cm-btn-or" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer" onClick={(e) => void onShare(e)}>WhatsApp</a>
        <button type="button" className="tc-chip" onClick={() => void onCopy()}>{copied ? 'Copied' : 'Copy link'}</button>
      </div>
    </section>
  );

  const first = p.dancers.slice(0, 6);
  const names = first.map((d, i) => <span key={d.key}>{i === 0 ? '' : i === first.length - 1 ? ' and ' : ', '}<Link to={d.href}>{d.name}</Link></span>);
  const qa: Array<[string, ReactNode]> = listed && first.length ? [
    [`Who dances bachata in ${p.city}?`, <>{p.dancers.length} dancers are listed in {p.city}{p.dancers.length > 6 ? ', among them ' : ': '}{names}.</>],
    ['How do I find a dance partner?', <>Make your profile, then turn on looking for a partner. <Link className="go" to={p.partnerHref}>See who is looking</Link></>],
    ...(p.signedIn ? [] : [['How do I get on this page?', <>Make a free profile with your first name, city, lead or follow and a photo. <Link className="go" to={p.joinHref} onClick={() => p.onJoin?.('page')}>Create your profile</Link></>] as [string, ReactNode]]),
  ] : [];

  const gate = sheet === 'invite-partner' ? 'partner' : 'plans';
  const inviteWords: Partial<Record<SheetName, [string, string]>> = {
    'invite-tonight': ['See who is out tonight', 'Make a free profile to see which dancers are going.'],
    'invite-fest': [`See who is going to ${p.festival}`, 'Make a free profile to see which dancers are going.'],
    'invite-partner': ['Find a dance partner', 'Make a free profile with a photo to see who is looking.'],
  };

  return (
    <GlobalLayout showSubheader={false} gradientPalette="dj" breadcrumbs={buildBreadcrumbs('dancers')}>
      <div className="cm-page tcd dnd">
        <main className={listed ? 'cm-wrap has-fab' : 'cm-wrap'}>
          <div className="cm-hero enter">
            <div className="cm-ballwrap"><span className="dn-emoji" aria-hidden="true">&#128131;</span></div>
            <h1 className="cm-h1">Meet<br /><b>Dancers</b></h1>
            <button type="button" className="dn-city" aria-label={`Dancers in ${p.city}. Change city`} onClick={() => setSheet('city')}>
              <span>{p.city}</span><em>Change</em>
            </button>
          </div>
          {p.mine}
          {body}
          {listed && invite}
          {p.state !== 'failed' && (
            <div className="s2 dn-dirs">
              <nav className="s2-strip" aria-label="Other directories">
                {p.cards.map((c) => <Link key={c.id} to={c.href} aria-label={`Open the ${c.title} directory`}>{c.title} <em aria-hidden="true">&rsaquo;</em></Link>)}
              </nav>
            </div>
          )}

          {qa.length > 0 && (
            <section className="s6" aria-label="Questions and answers">
              <div className="tc-sep" />
              <div className="tc-hrow"><h2 className="tc-h2">Questions</h2></div>
              <dl>{qa.map(([q, a]) => <div key={q} style={{ display: 'contents' }}><dt>{q}</dt><dd className="s6-a">{a}</dd></div>)}</dl>
            </section>
          )}

          {listed && !sheet && onScreenLayer(
            typing ? (
              <div className="sb sb-dock in" role="search">
                <input autoFocus placeholder="Search by name" aria-label="Search by name" enterKeyHint="done" autoComplete="off" value={query}
                  onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setTyping(false); }} />
                {query && <button type="button" className="tc-x" aria-label="Clear" onClick={() => setQuery('')}>&times;</button>}
                <button type="button" className="sb-done" onClick={() => setTyping(false)}>Done</button>
              </div>
            ) : (
              <button type="button" className="sb sb-fab" aria-label="Search by name" onClick={() => setTyping(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
                <span className="sb-word">{query || 'Search'}</span>
              </button>
            ),
          )}
        </main>
        {sheet && onScreenLayer(
          <div className="tc-shade" onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
            <div className="tc-sheet" role="dialog" aria-modal="true">
              {sheet === 'city' && (
                <>
                  <h3>Choose a city</h3>
                  {p.cities.map((c) => (
                    <button key={c.slug} type="button" className={c.name === p.city ? 'tc-row dn-row on' : 'tc-row dn-row'} onClick={() => { setQuery(''); setSheet(null); p.onPickCity(c.slug); }}>
                      <span>{c.name === p.city && <>&#10003;&nbsp; </>}{c.name}</span><span>{c.count}</span>
                    </button>
                  ))}
                </>
              )}
              {inviteWords[sheet] && (
                <>
                  <h3>{inviteWords[sheet]![0]}</h3>
                  <p className="tc-note">{inviteWords[sheet]![1]}</p>
                  <Link className="cm-btn cm-btn-or dn-wide" to={gate === 'partner' ? p.gateHrefs.partner : p.gateHrefs.plans} onClick={() => p.onJoin?.(gate)}>Create your free profile</Link>
                  <button type="button" className="tc-row" onClick={() => setSheet(null)}>Not now</button>
                </>
              )}
            </div>
          </div>,
        )}
      </div>
    </GlobalLayout>
  );
}
