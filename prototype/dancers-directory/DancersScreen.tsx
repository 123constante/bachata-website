// Public Dancers list: the screen only. Everything it shows arrives as props; its state is what the
// visitor has typed, picked or opened. Look comes from community.css + teachers.css, extras in dancers.css.
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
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
  cities: Array<{ slug: string; name: string }>;
  /** Newest first. Teachers and DJs are already left out. */
  dancers: Dancer[];
  others: OtherDancer[];
  /** The next festival somebody listed is going to. */
  festival: string | null;
  signedIn: boolean;
  /** "Not on this page yet" card or "You are on this page" line; none for teachers and DJs. */
  mine?: ReactNode;
  cards: Array<{ id: string; title: string; href: string }>;
  joinHref: string;
  partnerHref: string;
  inviteUrl: string;
  /** Filter layout on trial: one is picked before the build. */
  layout: 'more' | 'all';
  /** Drawing only: what is already tapped. */
  start?: { role?: Role; style?: string; language?: string; tonight?: boolean; fest?: boolean; query?: string; sheet?: SheetName };
  onPickCity: (slug: string) => void;
  onRetry: () => void;
};

export type SheetName = 'city' | 'role' | 'style' | 'language' | 'more' | 'invite-tonight' | 'invite-fest' | 'invite-partner';

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const onScreenLayer = (children: ReactNode) => createPortal(<div className="tcd cm-page tc-layer">{children}</div>, document.body);
const uniq = (a: string[]) => [...new Set(a)].sort();

function Cell({ name, photo, city, href }: { name: string; photo: string | null; city?: string; href: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <Link to={href} className="cm-card is-visible">
      <span className="cm-ph" aria-hidden="true">
        {photo && !broken ? <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : name.charAt(0).toUpperCase()}
      </span>
      <span className="cm-nm">{name}</span>
      {city && <span className="cm-rl">{city}</span>}
    </Link>
  );
}

function Choice({ options, value, all, onPick }: { options: string[]; value: string | null; all: string; onPick: (v: string | null) => void }) {
  return (
    <div className="tc-two">
      {[null, ...options].map((o) => (
        <button key={o ?? ''} type="button" aria-pressed={value === o} className={value === o ? 'tc-chip on' : 'tc-chip'} onClick={() => onPick(o)}>{o ?? all}</button>
      ))}
    </div>
  );
}

export function DancersScreen(p: DancersScreenProps) {
  const [role, setRole] = useState<Role | null>(p.start?.role ?? null);
  const [style, setStyle] = useState<string | null>(p.start?.style ?? null);
  const [language, setLanguage] = useState<string | null>(p.start?.language ?? null);
  const [tonight, setTonight] = useState(p.start?.tonight ?? false);
  const [fest, setFest] = useState(p.start?.fest ?? false);
  const [query, setQuery] = useState(p.start?.query ?? '');
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<SheetName | null>(p.start?.sheet ?? null);
  const [copied, setCopied] = useState(false);

  const listed = p.state === 'ok';
  const clear = () => { setRole(null); setStyle(null); setLanguage(null); setTonight(false); setFest(false); setQuery(''); };
  const filtered = !!(role || style || language || tonight || fest || query);
  // "Both" answers either side.
  const shown = p.dancers.filter((d) => (!query || fold(d.name).includes(fold(query.trim())))
    && (!role || d.role === role || d.role === 'Both')
    && (!style || d.styles.includes(style))
    && (!language || d.languages.includes(language))
    && (!tonight || d.tonight) && (!fest || d.festival));
  const styles = uniq(p.dancers.flatMap((d) => d.styles));
  const languages = uniq(p.dancers.flatMap((d) => d.languages));
  const newest = p.dancers.filter((d) => d.isNew).slice(0, 12);
  // Signed out nobody is told who is going, so the two chips always show and lead to the invite.
  const showTonight = !p.signedIn || p.dancers.some((d) => d.tonight);
  const showFest = !!p.festival && (!p.signedIn || p.dancers.some((d) => d.festival));
  const others = filtered && !query ? [] : p.others.filter((d) => !query || fold(d.name).includes(fold(query.trim())));

  const chip = (label: string, on: boolean, onClick: () => void, caret = false) => (
    <button key={label} type="button" className={on ? 'tc-chip on' : 'tc-chip'} aria-pressed={caret ? undefined : on} aria-haspopup={caret ? 'dialog' : undefined} onClick={onClick}>
      {label}{caret && <i aria-hidden="true"> &#9662;</i>}
    </button>
  );
  const tonightChip = showTonight && chip('Out tonight', tonight, () => (p.signedIn ? setTonight(!tonight) : setSheet('invite-tonight')));
  const festChip = showFest && chip(`Going to ${p.festival}`, fest, () => (p.signedIn ? setFest(!fest) : setSheet('invite-fest')));
  const roleChip = chip(role ?? 'Lead or follow', !!role, () => setSheet('role'), true);
  const styleChip = chip(style ?? 'Style', !!style, () => setSheet('style'), true);
  const langChip = languages.length > 0 && chip(language ?? 'Language', !!language, () => setSheet('language'), true);

  const filters = (
    <div className={p.layout === 'all' ? 'dn-filters dn-all' : 'dn-filters'} role="group" aria-label="Filter the dancers">
      {tonightChip}{festChip}{p.layout === 'all' ? <>{roleChip}{styleChip}{langChip}</> : (
        <>{roleChip}{styleChip}{chip(language ? `More: ${language}` : 'More', !!language, () => setSheet('more'), true)}</>
      )}
    </div>
  );

  const grid = (list: Dancer[]) => {
    const cells: ReactNode[] = list.map((d) => <Cell key={d.key} name={d.name} photo={d.photo} href={d.href} />);
    if (!p.signedIn && !filtered) cells.splice(Math.min(3, cells.length), 0, (
      <Link key="you" to={p.joinHref} className="cm-card is-visible s1-you">
        <span className="cm-ph" aria-hidden="true">+</span><span className="cm-nm">You?</span><span className="cm-rl">Join free</span>
      </Link>
    ));
    return <div className="cm-grid">{cells}</div>;
  };

  const otherCities = others.length > 0 && (
    <>
      <div className="tc-sep" />
      <div className="tc-hrow"><h2 className="tc-h2">Other cities</h2></div>
      <div className="tc-strip">{others.map((d) => <Cell key={d.key} name={d.name} photo={d.photo} city={d.city} href={d.href} />)}</div>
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
          <Link className="cm-btn cm-btn-or" to={p.joinHref}>Create your free profile</Link>
        </div>
        <button type="button" className="tc-chip dn-mid" onClick={() => setSheet('city')}>See another city</button>
        {otherCities}
      </>
    );
  } else {
    body = (
      <>
        {!filtered && newest.length >= 3 && (
          <>
            <div className="tc-hrow"><h2 className="tc-h2">New this week</h2></div>
            <div className="tc-strip">{newest.map((d) => <Cell key={d.key} name={d.name} photo={d.photo} href={d.href} />)}</div>
            <div className="tc-sep" />
          </>
        )}
        {filters}
        {(tonight || fest) && (
          <p className="tc-note">
            {tonight && <>Going out in {p.city} tonight. <Link className="dn-go" to="/tonight">See tonight&rsquo;s nights &rsaquo;</Link></>}
            {!tonight && fest && <>Dancers going to {p.festival}.</>}
          </p>
        )}
        {grid(shown)}
        {!shown.length && (
          <div className="cm-empty">
            <p>{query ? <>No dancers match &ldquo;{query}&rdquo;.</> : <>No dancers match.</>}</p>
            <button type="button" className="cm-btn cm-btn-or" onClick={clear}>Clear filters</button>
          </div>
        )}
        {otherCities}
      </>
    );
  }

  const share = `Join me on Bachata Calendar ${p.inviteUrl}`;
  const invite = (
    <section className="dn-invite" aria-labelledby="dn-invite-title">
      <h2 id="dn-invite-title">Bring a dance friend</h2>
      <p>Send them the link to make their free profile.</p>
      <div>
        <a className="cm-btn cm-btn-or" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <button type="button" className="tc-chip" onClick={() => { void navigator.clipboard?.writeText(share); setCopied(true); }}>{copied ? 'Copied' : 'Copy link'}</button>
      </div>
    </section>
  );

  const first = p.dancers.slice(0, 6);
  const names = first.map((d, i) => <span key={d.key}>{i === 0 ? '' : i === first.length - 1 ? ' and ' : ', '}<Link to={d.href}>{d.name}</Link></span>);
  const qa: Array<[string, ReactNode]> = listed && first.length ? [
    [`Who dances bachata in ${p.city}?`, <>{p.dancers.length} dancers are listed in {p.city}{p.dancers.length > 6 ? ', among them ' : ': '}{names}.</>],
    ['How do I find a dance partner?', <>Make your profile, then turn on looking for a partner. <Link className="go" to={p.partnerHref}>See who is looking</Link></>],
    ['How do I get on this page?', <>Make a free profile with your first name, city, lead or follow and a photo. <Link className="go" to={p.joinHref}>Create your profile</Link></>],
  ] : [];

  const inviteWords: Partial<Record<SheetName, [string, string]>> = {
    'invite-tonight': ['See who is out tonight', 'Make a free profile to see which dancers are going.'],
    'invite-fest': [`See who is going to ${p.festival}`, 'Make a free profile to see which dancers are going.'],
    'invite-partner': ['Find a dance partner', 'Make a free profile with a photo to see who is looking.'],
  };
  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setSheet(null); };
  const lang = <Choice options={languages} value={language} all="Any language" onPick={pick(setLanguage)} />;

  return (
    <GlobalLayout showSubheader={false} gradientPalette="dj" breadcrumbs={buildBreadcrumbs('dancers')}>
      <div className="cm-page tcd dnd">
        <main className={listed ? 'cm-wrap has-fab' : 'cm-wrap'}>
          <div className="cm-hero enter">
            <div className="cm-ballwrap"><span className="dn-emoji" aria-hidden="true">&#128131;</span></div>
            <h1 className="cm-h1">Meet<br /><b>Dancers</b></h1>
            <button type="button" className="s5-in" aria-label={`Dancers in ${p.city}. Change city`} onClick={() => setSheet('city')}>
              <span>in {p.city}</span>
              <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></i>
            </button>
            <p className="cm-subt">See who dances bachata near you.</p>
          </div>

          <div className="tc-promo first">
            {p.state !== 'failed' && (
              <div className="s2">
                <nav className="s2-strip" aria-label="Other directories">
                  {p.cards.map((c) => <Link key={c.id} to={c.href} aria-label={`Open the ${c.title} directory`}>{c.title} <em aria-hidden="true">&rsaquo;</em></Link>)}
                </nav>
              </div>
            )}
          </div>
          {p.mine}
          {listed && (p.signedIn
            ? <Link className="dn-partner" to={p.partnerHref}>Find a dance partner <em aria-hidden="true">&rsaquo;</em></Link>
            : <button type="button" className="dn-partner" onClick={() => setSheet('invite-partner')}>Find a dance partner <em aria-hidden="true">&rsaquo;</em></button>)}
          {body}
          {listed && invite}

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
                    <button key={c.slug} type="button" className={c.name === p.city ? 'tc-row on' : 'tc-row'} onClick={() => { clear(); setSheet(null); p.onPickCity(c.slug); }}>
                      {c.name === p.city && <>&#10003;&nbsp; </>}{c.name}
                    </button>
                  ))}
                </>
              )}
              {sheet === 'role' && <><h3>Lead or follow?</h3><Choice options={['Lead', 'Follow']} value={role} all="Everyone" onPick={(v) => { setRole(v as Role | null); setSheet(null); }} /></>}
              {sheet === 'style' && <><h3>Which style?</h3><Choice options={styles} value={style} all="All styles" onPick={pick(setStyle)} /></>}
              {sheet === 'language' && <><h3>Which language?</h3>{lang}</>}
              {sheet === 'more' && <><h3>Language</h3>{lang}</>}
              {inviteWords[sheet] && (
                <>
                  <h3>{inviteWords[sheet]![0]}</h3>
                  <p className="tc-note">{inviteWords[sheet]![1]}</p>
                  <Link className="cm-btn cm-btn-or dn-wide" to={p.joinHref}>Create your free profile</Link>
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
