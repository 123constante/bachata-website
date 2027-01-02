import { cloneElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { FaceUploader, type FaceStage, type FaceStep, type PhotoBackground } from '@/components/profile/FaceUploader';
import { PHOTO_BADGE, PHOTO_WORDS } from '../cream/photoWords';
import './photoStep.css';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { flags } from '@/lib/featureFlags';
import { APP_HOME_PATH, onboardingEndLabel } from '@/lib/accountRouting';
import { ladderRows } from '@/lib/yearsDancing';
import { BUYER_ROLES, type BuyerRole, type DanceRole, type DancerDelta } from '../../api/types';
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from '../../api/messageUs';
import { ROLE_CHOICES } from './model';
import { creamLine, PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, POSTER_STEPS, ROLE_ROW_TEXT, PARTNER_ROLES_V3, PARTNER_YEARS_V3, type PartnerDraftV3 } from './modelV3';
import { useLazy } from './useLazy';
import { useBuyerFirstName } from './useBuyerFirstName';
import { linkTarget } from './bioModel';
import { readPosterDraft, writePosterDraft } from './posterDraft';
import type { CardProps } from './steps';
import { cleanFirstName, firstNameHint, firstNameProblem, firstNameState } from '@/modules/dancer-app/firstNameRule';
import { toDancerError } from '../../api/errors';
import creamCss from '../cream/cream.css?raw';
import { CityScreen, LeadScreen, Message, NameScreen, type Step } from '../cream/Signup';
import { Face, Frame, Who, type Card } from '../cream/parts';
import './posterSignup.css';

/*
 * Sign-up poster steps 2-7 and the finished screen (flags.dancerSignupPoster), spec cases Name, City,
 * No-city-match, Lead, Styles, Years, Partner-question, Partner-sheet and Done. Each saves exactly the key today's card saves for it.
 */

/** draftUser: the signed-in account whose unsaved answer is kept per step (posterDraft); absent = no draft. */
type PosterCardProps = Omit<CardProps, 'tag'> & { draftUser?: string | null; plain?: boolean };

const SAVE_FAILED_MESSAGE = 'Hi! My Bachata Calendar sign-up would not save. Please can you help?';

/** Spec Save-failed: the quiet "Message us on WhatsApp" button under a save error line. */
export const SaveFailedHelp = () => (
  <a className="poster-signup-q" data-testid="poster-save-help" href={dancerMessageUsUrl(SAVE_FAILED_MESSAGE)} target="_blank" rel="noopener noreferrer">
    Message us on WhatsApp
  </a>
);

/*
 * The cream look (owner approved 2027-01). ../cream/ is the drawing itself, copied byte for byte and never edited: it
 * only shows things. Everything it cannot say (a real error, the WhatsApp help, labels for a screen reader) is added here.
 */

/** What every cream question shows besides its own answer. */
export type CreamFrame = { card: Card; count?: string; onBack?: () => void; onNotNow?: () => void };

/**
 * The drawing's own rules, and only those: cream.css also styles html, body, every p and the mockup's toolbar, which
 * would repaint the whole site if it were imported. One rule per line there. Three classes: wins over the app shell.
 */
export const creamRules = (css: string): string =>
  css.split(/\r?\n/).filter((l) => /^(\.dc |@keyframes |@media \(prefers-reduced-motion)/.test(l)).join('\n').replace(/\.dc(?= )/g, '.dc.dc.dc');
const CREAM_RULES = creamRules(creamCss);

type Tags = Record<string, Record<string, string>>;
const FRAME_TAGS: Tags = {
  '.back': { 'data-testid': 'onboarding-back', 'aria-label': 'Back' },
  '.foot .btn.red': { 'data-testid': 'onboarding-continue' },
  '.foot > .reason': { 'data-testid': 'onboarding-why', 'aria-live': 'polite' },
  '.foot > .err': { 'data-testid': 'onboarding-error' },
  '.count': { 'data-testid': 'poster-step' },
};

/** Drawn lines that are not true right now: "No match" while searching, the list's name over no list, the standard failure beside the real one. */
const HIDES = { nomatch: ['.hint', '.hint + .btn.line'], label: ['.lbl'], line: ['.foot > .err'] } as const;
type Hide = keyof typeof HIDES;

/** A list with one answer is a radio group, as it was before the cream look; the tick is the look's, not part of the name. */
const asRadio = (el: Element) => {
  const on = el.getAttribute('aria-pressed');
  if (on !== null) {
    el.setAttribute('aria-checked', on);
    el.removeAttribute('aria-pressed');
  }
  if (el.getAttribute('role') === 'radio') return;
  el.setAttribute('role', 'radio');
  el.setAttribute('aria-label', [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').replace(/^\u2713\s*/, ''));
};

/** One cream screen. tags: names the drawing's elements do not carry. radios: the single-answer list on it. */
/* '' is what `cond && 'line'` infers here (strictNullChecks is off). */
export const CreamPage = ({ note, tags, hide = [], radios, onNotNow, onEnter, children }: { note?: ReactNode; tags?: Tags; hide?: readonly (Hide | false | '')[]; radios?: '.rows' | '.chips'; onNotNow?: () => void; onEnter?: () => void; children: ReactNode }) => {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const page = box.current;
    if (!page) return;
    const all = (at: string) => [...page.querySelectorAll<HTMLElement>(`:scope > ${at}`)];
    for (const [name, lines] of Object.entries(HIDES)) lines.flatMap(all).forEach((el) => { el.hidden = hide.includes(name as Hide); });
    for (const [at, names] of Object.entries({ ...tags, ...FRAME_TAGS })) {
      all(at).forEach((el) => Object.entries(names).forEach(([k, v]) => {
        if (el.hidden) el.removeAttribute(k);
        else if (!el.hasAttribute(k)) el.setAttribute(k, v);
      }));
    }
    if (radios) {
      all(radios).forEach((el) => el.setAttribute('role', 'radiogroup'));
      all(`${radios} > .chip`).forEach(asRadio);
    }
  });
  return (
    <div
      ref={box}
      className="dc cream-signup"
      data-testid="poster-frame"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        if (onEnter) onEnter();
        else e.target.blur();
      }}
    >
      <style>{CREAM_RULES}</style>
      {children}
      {onNotNow ? <button type="button" className="corner" data-testid="onboarding-not-now" onClick={onNotNow}>Not now</button> : null}
      {note ? <div className="cream-note">{note}</div> : null}
    </div>
  );
};

/** The drawn failure line says "check your connection"; the server's own words win when it has any. */
const STANDARD_FAILURE = toDancerError(null).message;
type Save = { busy?: boolean; error?: string | null; plain?: boolean };
const ownWords = ({ error, plain }: Save) => Boolean(error) && (plain || error !== STANDARD_FAILURE);

/** The button is off while it saves, and says so. A refusal (plain) keeps "Continue"; a failed save reads "Try again". */
const creamStep = (frame: CreamFrame, save: Save, why: string, onNext: () => void): Step => ({
  card: frame.card, count: frame.count, onBack: frame.onBack, onNext, why: save.busy ? 'Saving\u2026' : why, error: Boolean(save.error && !save.plain),
});

/** The error the drawing has no words for, and the WhatsApp help under a failed save. */
export const SaveNote = (save: Save) =>
  save.error ? (
    <>
      {ownWords(save) ? <p className="err" role="alert" data-testid="onboarding-error">{save.error}</p> : null}
      {save.plain ? null : <SaveFailedHelp />}
    </>
  ) : null;
/** The drawn line steps aside when the real one is shown. */
export const hideFor = (save: Save) => ownWords(save) && ('line' as const);

/**
 * Error line, Continue pinned to the bottom, and the reason it is disabled (spec .err / .go / .why).
 * A shown error is a SAVE error (spec Save-failed): WhatsApp button under it and the main button reads "Try again".
 * plain = a validation or bad-link line: its own look, no WhatsApp button, the label unchanged.
 */
const Foot = ({ error, plain, busy, disabled, why, label = 'Continue', id = 'onboarding', goId, onGo, after }: { after?: ReactNode; error?: string | null; plain?: boolean; busy?: boolean; disabled?: boolean; why?: string | null; label?: string; id?: string; goId?: string; onGo: () => void }) => (
  <>
    {error ? (
      <p className="poster-signup-err" role="alert" data-testid={`${id}-error`}>
        {error}
      </p>
    ) : null}
    {error && !plain ? <SaveFailedHelp /> : null}
    <div className="poster-signup-foot">
      <button type="button" className="poster-signup-go" data-testid={goId ?? `${id}-continue`} disabled={disabled || busy} aria-busy={busy || undefined} onClick={onGo}>
        {busy ? 'Saving\u2026' : error && !plain ? 'Try again' : label}
      </button>
      <div className="poster-signup-why" data-testid={`${id}-why`}>
        {disabled ? why : null}
      </div>
      {after}
    </div>
  </>
);

const Head = ({ title, line }: { title: ReactNode; line: ReactNode }) => (
  <>
    <h1>{title}</h1>
    <p>{line}</p>
  </>
);

/**
 * Step 2: first name only. A stored display_name is never sent, so never cleared.
 * No stored first_name and no kept draft: the Stripe buyer name (useBuyerFirstName) fills the box if the
 * person has not typed in it yet; the pre-fill writes no draft and saves nothing until they tap.
 */
export const PosterName = ({ profile, busy, error, plain, onSubmit, draftUser, frame }: PosterCardProps & { frame: CreamFrame }) => {
  const [draft] = useState(() => readPosterDraft(draftUser, 'name', profile.first_name));
  const [first, setFirstState] = useState(() => draft?.first ?? profile.first_name ?? '');
  const buyer = useBuyerFirstName(!draft && !profile.first_name?.trim());
  const typed = useRef(false);
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (buyer === null || typed.current) return;
    setFirstState(buyer);
    setPrefilled(true);
  }, [buyer]);
  const setFirst = (v: string) => {
    // What is on its way to the server is what stays in the box.
    if (busy) return;
    typed.current = true;
    setFirstState(v);
    writePosterDraft(draftUser, 'name', { first: v }, profile.first_name);
  };
  const ready = firstNameProblem(first) === null;
  const saved = cleanFirstName(profile.first_name ?? '');
  const refused = firstNameState(saved).kind === 'short';
  const submit = () => {
    if (ready && !busy) onSubmit({ first_name: cleanFirstName(first) });
  };
  const why = ready ? '' : first.trim() ? firstNameHint(first, false).text : 'Type your first name.';
  const save = { busy, error, plain };
  return (
    <CreamPage
      onNotNow={frame.onNotNow}
      onEnter={submit}
      hide={[hideFor(save)]}
      tags={{ '.box': { 'data-testid': 'first-name-input', 'aria-label': 'First name', id: 'ob-first', autocapitalize: 'words', enterkeyhint: 'next' } }}
      note={<>
        {prefilled ? <p className="hint">Is this your name? It is from your payment. Change it if it is wrong.</p> : null}
        {refused ? <p className="hint">Your name is saved as <b className="nr-saved">&ldquo;{saved}&rdquo;</b>. Names now need 3 letters or more.</p> : null}
        <SaveNote {...save} />
      </>}
    >
      <NameScreen step={creamStep({ ...frame, card: { ...frame.card, name: first } }, save, why, submit)} name={first} onName={setFirst} />
    </CreamPage>
  );
};

type City = { id: string; name: string; country?: string };
type Search = { state: 'loading' } | { state: 'failed' } | { state: 'ok'; rows: City[] };

const SEARCH_LIMIT = 5;
const STYLES_WAIT_MS = 4000;
const DEBOUNCE_MS = 300;

/** search_cities_any_v1 rows -> {id, name}; anything malformed is dropped. */
const toCities = (data: unknown): City[] =>
  (Array.isArray(data) ? data : []).flatMap((r: { city_id?: unknown; city_name?: unknown; country_name?: unknown }) => (typeof r?.city_id === 'string' && typeof r?.city_name === 'string' ? [{ id: r.city_id, name: r.city_name, country: typeof r.country_name === 'string' ? r.country_name : undefined }] : []));

const addCityUrl = dancerMessageUsUrl(ADD_CITY_MESSAGE);

/** Step 3: inline search, rows as drawn. Typing never clears the pick; a failed search is not "no match". */
export const PosterCity = ({ profile, busy, error, plain, onSubmit, draftUser, notes, frame }: PosterCardProps & { notes?: ReactNode; /** Sign-up: the cream look. Left out (the teacher journey): the poster look. */ frame?: CreamFrame }) => {
  // A kept draft (typed search and pick) wins over the saved city.
  const [draft] = useState(() => readPosterDraft(draftUser, 'city', profile.based_city_id));
  const [query, setQueryState] = useState(draft?.query ?? '');
  const [pick, setPickState] = useState<City | null>(draft ? draft.pick : profile.based_city_id ? { id: profile.based_city_id, name: profile.city_name ?? 'Your city' } : null);
  const setQuery = (q: string) => {
    if (busy) return;
    setQueryState(q);
    writePosterDraft(draftUser, 'city', { query: q, pick }, profile.based_city_id);
  };
  const setPick = (c: City) => {
    if (busy) return;
    setPickState(c);
    writePosterDraft(draftUser, 'city', { query, pick: c }, profile.based_city_id);
  };
  const [search, setSearch] = useState<Search>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setSearch({ state: 'loading' });
    const t = setTimeout(() => {
      rpcLoose('search_cities_any_v1', { p_query: query.trim(), p_limit: SEARCH_LIMIT }).then(
        (r) => live && setSearch(r.error ? { state: 'failed' } : { state: 'ok', rows: toCities(r.data) }),
        () => live && setSearch({ state: 'failed' }),
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, attempt]);
  const rows = search.state === 'ok' ? search.rows : [];
  // A saved or earlier pick stays visible even when the first results do not carry it.
  const shown = pick && !rows.some((c) => c.id === pick.id) ? [pick, ...rows] : rows;
  // An empty list with nothing typed is a list that did not load, not "no match".
  const empty = search.state === 'ok' && rows.length === 0 && !query.trim();
  // The line over the rows says what they are: a short list of big cities, or what the search found.
  const typed = query.trim();
  const clear = flags.teacherDancer; // the clearer city step; off = the words of today
  const label = !clear ? null : rows.length === 0 ? (pick ? 'Your city' : null) : typed ? <>Cities matching &ldquo;{typed}&rdquo;</> : 'Big cities. Search above for more.';
  const submit = () => {
    if (pick && !busy) onSubmit({ based_city_id: pick.id });
  };
  const rowName = (c: City) => (c.country && shown.some((s) => s.id !== c.id && s.name === c.name) ? `${c.name}, ${c.country}` : c.name);
  if (frame) {
    const lost = search.state === 'failed' || empty;
    const noMatch = search.state === 'ok' && rows.length === 0 && !empty;
    // The drawing knows a city by its words: two rows never share them.
    const byName = new Map<string, City>();
    for (const c of shown) {
      let name = rowName(c);
      for (let n = 2; byName.has(name); n++) name = `${rowName(c)} (${n})`;
      byName.set(name, c);
    }
    const names = [...byName.keys()];
    const save = { busy, error, plain };
    const waiting = search.state === 'loading';
    return (
      <CreamPage
        onNotNow={frame.onNotNow}
        radios=".rows"
        hide={[hideFor(save), !noMatch && 'nomatch', !rows.length && 'label']}
        tags={{ '.box': { 'data-testid': 'poster-city-search', 'aria-label': 'Search for your city', enterkeyhint: 'search' }, '.rows': { 'aria-label': 'Your city' }, '.rows .chip': { 'data-testid': 'poster-city-row' }, '.hint + .btn.line': { 'data-testid': 'poster-city-nomatch' }, '.lbl': { 'data-testid': 'poster-city-label' } }}
        note={<>
          {waiting && !names.length ? <p className="hint" aria-busy="true">Searching&hellip;</p> : null}
          {lost ? (
            <>
              <p className="err" role="alert" data-testid="poster-city-failed">The city search did not load. Check your connection and try again.</p>
              <button type="button" className="btn line" data-testid="poster-city-retry" onClick={() => setAttempt((n) => n + 1)}>Try the search again</button>
            </>
          ) : null}
          <SaveNote {...save} />
        </>}
      >
        <CityScreen
          step={creamStep({ ...frame, card: { ...frame.card, line: creamLine(profile.dance_role, pick?.name) } }, save, pick ? '' : 'Pick your city from the list to continue.', submit)}
          query={query}
          onQuery={setQuery}
          matches={noMatch ? [] : names}
          picked={names.find((n) => byName.get(n)?.id === pick?.id) ?? ''}
          onPick={(n) => { const c = byName.get(n); if (c) setPick({ id: c.id, name: c.name }); }}
          onMessage={() => window.open(addCityUrl, '_blank', 'noopener,noreferrer')}
        />
      </CreamPage>
    );
  }
  return (
    <>
      <Head title="Where do you dance?" line={clear ? 'Search hundreds of cities, or tap one below.' : 'Every city is open. Type to search.'} />
      <input className={clear ? 'poster-signup-f poster-signup-find' : 'poster-signup-f'} aria-label="Search for your city" placeholder={clear ? 'Type your city' : 'Search your city'} data-testid="poster-city-search" autoComplete="off" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} />
      {label ? (
        <p className="poster-signup-lbl" data-testid="poster-city-label">
          {label}
        </p>
      ) : null}
      <div role="radiogroup" aria-label="Your city">
        {shown.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={pick?.id === c.id} className="poster-signup-o" data-testid="poster-city-row" onClick={() => setPick(c)}>
            {rowName(c)}
          </button>
        ))}
      </div>
      {search.state === 'failed' || empty ? (
        <>
          <p className="poster-signup-err" role="alert" data-testid="poster-city-failed">
            The city search did not load. Check your connection and try again.
          </p>
          <button type="button" className="poster-signup-q" data-testid="poster-city-retry" onClick={() => setAttempt((n) => n + 1)}>
            Try the search again
          </button>
        </>
      ) : search.state === 'loading' && shown.length === 0 ? (
        <p className="poster-signup-q" aria-busy="true">
          Searching&hellip;
        </p>
      ) : search.state === 'ok' && rows.length === 0 ? (
        <>
          <a className="poster-signup-o" data-testid="poster-city-nomatch" href={addCityUrl} target="_blank" rel="noopener noreferrer">
            No match. Message us and we add your city
          </a>
          {clear ? <p className="poster-signup-help">Or search for the nearest city for now. You can change it later.</p> : null}
        </>
      ) : search.state === 'ok' && !clear ? (
        <a className="poster-signup-q" data-testid="poster-city-ask" href={addCityUrl} target="_blank" rel="noopener noreferrer">
          Not listed? Message us and we add your city
        </a>
      ) : search.state === 'ok' ? (
        <p className="poster-signup-help">
          Can&rsquo;t find your city? Pick the nearest one for now, or{' '}
          <a data-testid="poster-city-ask" href={addCityUrl} target="_blank" rel="noopener noreferrer">
            message us on WhatsApp
          </a>{' '}
          and we add yours.
        </p>
      ) : null}
      {notes}
      <Foot error={error} plain={plain} busy={busy} disabled={!pick} why={search.state === 'ok' && rows.length === 0 ? null : 'Pick your city from the list to continue.'} onGo={submit} />
    </>
  );
};

const LEAD_TAGS = Object.fromEntries(ROLE_CHOICES.map((c, i) => [`.chips .chip:nth-child(${i + 1})`, { 'data-testid': `poster-lead-${c.label.toLowerCase()}` }]));

/** Step 4: the three drawn options, saved as today's ROLE_CHOICES values. */
export const PosterLead = ({ profile, busy, error, plain, onSubmit, draftUser, frame }: PosterCardProps & { frame?: CreamFrame }) => {
  const [role, setRoleState] = useState<DanceRole | null>(() => readPosterDraft(draftUser, 'lead', profile.dance_role) ?? profile.dance_role);
  const setRole = (r: DanceRole) => {
    if (busy) return;
    setRoleState(r);
    writePosterDraft(draftUser, 'lead', r, profile.dance_role);
  };
  const submit = () => {
    if (role && !busy) onSubmit({ dance_role: role } satisfies DancerDelta);
  };
  if (frame) {
    const save = { busy, error, plain };
    return (
      <CreamPage radios=".chips" onNotNow={frame.onNotNow} hide={[hideFor(save)]} tags={{ '.chips': { 'aria-label': 'How you dance' }, ...LEAD_TAGS }} note={<SaveNote {...save} />}>
        <LeadScreen
          step={creamStep({ ...frame, card: { ...frame.card, line: creamLine(role, profile.city_name) } }, save, role ? '' : 'Pick Leader, Follower or Both to continue.', submit)}
          picked={ROLE_CHOICES.find((c) => c.value === role)?.label ?? ''}
          onPick={(label) => { const c = ROLE_CHOICES.find((x) => x.label === label); if (c) setRole(c.value); }}
        />
      </CreamPage>
    );
  }
  return (
    <>
      <Head title="Lead, follow, or both?" line="Helps partners find you." />
      <div role="radiogroup" aria-label="How you dance">
        {ROLE_CHOICES.map((c) => (
          <button key={c.value} type="button" role="radio" aria-checked={role === c.value} className="poster-signup-o" data-testid={`poster-lead-${c.label.toLowerCase()}`} onClick={() => setRole(c.value)}>
            {c.label}
          </button>
        ))}
      </div>
      <Foot error={error} plain={plain} busy={busy} disabled={!role} why="Pick Leader, Follower or Both to continue." onGo={submit} />
    </>
  );
};

type StepProps = { busy?: boolean; error?: string | null; plain?: boolean; onContinue: () => void };

const YEAR_ROWS = 11;

/** Step 6: one row per year from @/lib/yearsDancing (the stored start year, as YearsLadder). A stored year starts picked and in view. */
export const PosterYears = ({ year, onPick, notYet, onNotYet, busy, error, plain, onContinue }: StepProps & { year: number | null; onPick: (y: number) => void; notYet?: boolean; onNotYet?: () => void }) => {
  const all = useMemo(() => ladderRows(), []);
  const rows = all.slice(0, YEAR_ROWS);
  const earlier = all.slice(YEAR_ROWS);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = box.current;
    const on = list?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (list && on) list.scrollTop = Math.max(0, on.offsetTop - (list.clientHeight - on.offsetHeight) / 2);
    // Once, on arrival: a tap never scrolls the list.
  }, []);
  return (
    <>
      <Head title="How long have you danced?" line="Required. We store the year you started." />
      <div ref={box} className="poster-signup-rows" role="radiogroup" aria-label="When you started dancing">
        {onNotYet ? <button type="button" role="radio" aria-checked={!!notYet} className="poster-signup-o" data-testid="poster-year-none" onClick={onNotYet}>I don&rsquo;t dance yet</button> : null}
        {rows.map((r) => (
          <button key={r.year} type="button" role="radio" aria-checked={year === r.year} className="poster-signup-o" data-testid="poster-year" onClick={() => onPick(r.year)}>
            {r.label}
          </button>
        ))}
      </div>
      <select className="poster-signup-f" style={{ marginTop: 10 }} aria-label="Longer ago" data-testid="poster-year-earlier" value={earlier.some((r) => r.year === year) ? String(year) : ''} onChange={(e) => e.target.value && onPick(Number(e.target.value))}>
        <option value="">Longer ago? Pick a year</option>
        {earlier.map((r) => (
          <option key={r.year} value={r.year}>
            {r.year}
          </option>
        ))}
      </select>
      <Foot error={error} plain={plain} busy={busy} disabled={year === null && !notYet} why="Pick one to continue." onGo={onContinue} />
    </>
  );
};

/** A reload or return mid-flow says where the person was before the question shows again. */
export const PosterBackAgain = ({ card, n, total, onGo, onNotNow }: { card: Card; n: number; total: number; onGo: () => void; onNotNow: () => void }) => (
  <CreamPage tags={{ '.foot > .btn': { 'data-testid': 'poster-back-again-go' }, '.foot > .link': { 'data-testid': 'poster-back-again-not-now' } }}>
    <Message card={card} title="Welcome back" sub={`Your answers are saved. You were on question ${n} of ${total}.`} main="Carry on where I was" onMain={onGo} quiet="Not now" onQuiet={onNotNow} />
  </CreamPage>
);

/** A page or a list that did not load: the one drawn screen for it. */
export const CreamFailure = ({ off, retryId, onRetry, quiet, onQuiet }: { off?: boolean; retryId: string; onRetry: () => void; quiet: string; onQuiet: () => void }) => (
  <CreamPage tags={{ '.foot > .btn': { 'data-testid': retryId }, '.sub': { role: 'alert' } }} note={off ? <p className="hint" role="status">Trying again&hellip;</p> : null}>
    <Message title="That did not work" sub={STANDARD_FAILURE} main="Try again" onMain={() => { if (!off) onRetry(); }} quiet={quiet} onQuiet={onQuiet} />
  </CreamPage>
);

/** Step 7: Yes only selects; the caller opens the sheet on Continue. */
export const PosterPartner = ({ answer, onAnswer, busy, error, plain, onContinue }: StepProps & { answer: PartnerDraftV3['answer']; onAnswer: (a: 'yes' | 'no') => void }) => (
  <>
    <Head title="Looking for a dance partner?" line="Say yes and we show you to dancers who want a partner." />
    <div role="radiogroup" aria-label="Looking for a dance partner">
      <button type="button" role="radio" aria-checked={answer === 'yes'} className="poster-signup-o" data-testid="poster-partner-yes" onClick={() => onAnswer('yes')}>
        Yes, I am
      </button>
      <button type="button" role="radio" aria-checked={answer === 'no'} className="poster-signup-o" data-testid="poster-partner-no" onClick={() => onAnswer('no')}>
        No, just social dancing
      </button>
    </div>
    <Foot error={error} plain={plain} busy={busy} disabled={answer === null} why="Pick one to continue." onGo={onContinue} />
  </>
);

const Pills = ({ label, opts, on, pick, multi }: { label: string; opts: readonly { label: string; value: string }[]; on: (v: string) => boolean; pick: (v: string) => void; multi?: boolean }) => (
  <>
    <h3>{label}</h3>
    <div className="poster-signup-chips" role={multi ? 'group' : 'radiogroup'} aria-label={label}>
      {opts.map((o) => (
        <button key={o.value} type="button" role={multi ? undefined : 'radio'} aria-pressed={multi ? on(o.value) : undefined} aria-checked={multi ? undefined : on(o.value)} className="poster-signup-o" data-testid={`partner-pill-${o.label}`} onClick={() => pick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  </>
);

const YEAR_PILLS = PARTNER_YEARS_V3.map((y) => ({ label: y.label, value: y.id }));

/** The partner sheet (spec Partner-sheet). Close keeps the draft and saves nothing; Save is the only save. */
export const PosterPartnerSheet = ({ draft, busy, onChange, onClose, onSave }: { draft: PartnerDraftV3; busy?: boolean; onChange: (d: PartnerDraftV3) => void; onClose: () => void; onSave: () => void }) => {
  const ready = draft.kinds.length > 0 && draft.role !== null && draft.years !== null;
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => closeBtn.current?.focus(), []);
  // Closing hands focus back to the partner screen's Continue (it stays on screen under the sheet).
  const close = () => {
    const back = closeBtn.current?.closest('section')?.querySelector<HTMLElement>('[data-testid="onboarding-continue"]');
    onClose();
    back?.focus();
  };
  return (
    <div className="poster-signup-sheet" role="dialog" aria-modal="true" aria-label="Your ideal partner" data-testid="partner-sheet" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <button ref={closeBtn} type="button" className="poster-signup-close" data-testid="partner-sheet-close" onClick={close}>
        Close {'\u2715'}
      </button>
      <div className="poster-signup-smid">
        <h2>Your ideal partner</h2>
        <Pills label="What kind" multi opts={PARTNER_KINDS_V3} on={(v) => draft.kinds.includes(v)} pick={(v) => onChange({ ...draft, kinds: draft.kinds.includes(v) ? draft.kinds.filter((x) => x !== v) : [...draft.kinds, v] })} />
        <Pills label="Their role" opts={PARTNER_ROLES_V3} on={(v) => draft.role === v} pick={(v) => onChange({ ...draft, role: v })} />
        <Pills label="Years dancing" opts={YEAR_PILLS} on={(v) => draft.years === v} pick={(v) => onChange({ ...draft, years: v as PartnerDraftV3['years'] })} />
        <h3>Message</h3>
        <input className="poster-signup-f" aria-label="A line to potential partners" placeholder="A line to potential partners" data-testid="partner-details" maxLength={PARTNER_DETAILS_MAX} value={draft.details} onChange={(e) => onChange({ ...draft, details: e.target.value })} />
      </div>
      <Foot id="partner-sheet" label="Save" busy={busy} disabled={!ready} why="Pick a kind, their role and years dancing to save." onGo={onSave} />
    </div>
  );
};

/** Step 8 (spec Photo-compulsory / Photo-added): every photo button is today's photo hand-off; "Use this photo" is today's Continue. */
/** The uploader's buttons in the sign-up look: the step's red pill and outline button. */
const PHOTO_BUTTON = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', fontFamily: 'inherit' } as const;
const PHOTO_SKIN = { primary: { className: 'poster-signup-go', style: PHOTO_BUTTON }, second: { className: 'poster-signup-o', style: PHOTO_BUTTON } };

const CREAM_SKIN = { primary: { className: 'btn red', style: {} }, second: { className: 'btn line', style: {} } };

/**
 * Step 8 (P772): the shared uploader runs inside the step. One tap opens the picker; one "Use this photo"
 * saves and moves on. A photo already saved (claimed profile) is shown with "Use this photo" and no save.
 */
export const PosterPhoto = ({ photoUrl, send, onSignIn, onStage, busy, error, plain, onContinue, frame, top, startWhy }: StepProps & { /** A member who can say "Not now": words instead of "A photo is required". */ startWhy?: string; /** Sign-up: the cream look. */ frame?: CreamFrame; top?: ReactNode; photoUrl: string | null; send: (photo: Blob, background: PhotoBackground) => Promise<void>; onSignIn: () => void; onStage: (stage: FaceStage) => void }) => {
  const [stage, setStage] = useState<FaceStage>('idle');
  const idle = stage === 'idle';
  // The day's limit ('tomorrow') keeps a saved photo usable, so the step can still be passed (P981).
  const kept = (idle || stage === 'tomorrow') && Boolean(photoUrl);
  // At the limit the button keeps its own name: the line above it says "Upload photo is off until tomorrow." (P989).
  const second = (actions: ReactNode) => cloneElement(actions as ReactElement, { kind: 'second', ...(idle ? { children: 'Choose another photo' } : {}) });
  // On a short phone the pinned buttons would cover a failed-save message: bring it above them.
  useEffect(() => {
    document.querySelector('[data-testid="face-failure"]')?.scrollIntoView({ block: 'center' });
  }, [stage]);
  if (frame) {
    const save = { busy, error: kept ? error : null, plain };
    const why = !photoUrl && (idle || stage === 'refused') ? 'Add a photo to continue.' : '';
    // The badge, the title and its words follow the uploader's own step, so they stay while a picked photo opens.
    const head = (step: FaceStep, photo: ReactNode) => {
      const keeping = step === 'start' && Boolean(photoUrl);
      const [title, sub] = keeping ? ['Your photo', PHOTO_WORDS.ready[1]] : step === 'start' && startWhy ? [PHOTO_WORDS.start[0], startWhy] : PHOTO_WORDS[step];
      const badge = PHOTO_BADGE.includes(step);
      // A failed cut-out shows the empty badge, as drawn.
      const card = { ...frame.card, photo: step === 'start' ? photoUrl ?? undefined : undefined };
      return (
        <div>
          {badge ? <><div className="strap" /><div className="clip" /><div className="badge pbadge"><Face card={card} empty node={photo} /><Who card={card} /></div></> : null}
          <h1 className={badge ? (step === 'cutting' ? 'sr-only' : undefined) : 'cream-clear'}>{title}</h1>
          {sub ? <p className="sub" role={step === 'failed' ? 'alert' : undefined}>{sub}</p> : null}
          {top}
        </div>
      );
    };
    return (
      <CreamPage onNotNow={frame.onNotNow} hide={[hideFor(save)]} note={<SaveNote {...save} />}>
        <FaceUploader
          value={photoUrl}
          send={send}
          tone="light"
          required
          onStage={(next) => { setStage(next); onStage(next); }}
          onSignIn={onSignIn}
          skin={CREAM_SKIN}
          head={head}
          frame={(content, actions) => (
            <Frame
              onBack={frame.onBack}
              count={frame.count}
              error={Boolean(save.error && !plain)}
              foot={<>
                {kept && actions ? (
                  <>
                    <button type="button" className="btn red" data-testid="onboarding-continue" disabled={busy} onClick={onContinue}>{busy ? 'Saving\u2026' : save.error && !plain ? 'Try again' : 'Use this photo'}</button>
                    <div className="links">{second(actions)}</div>
                  </>
                ) : <div className="cream-actions">{actions}</div>}
                <p className="reason">{why}</p>
              </>}
            >
              <div className="cream-face" data-kept={kept || undefined}>{content}</div>
            </Frame>
          )}
        />
      </CreamPage>
    );
  }
  return (
    <>
      <h1>{idle ? 'Show us your face' : 'Your photo'}</h1>
      {idle && <p>A photo is required. Partners and organisers need to know who you are.</p>}
      <FaceUploader
        value={photoUrl}
        send={send}
        tone="light"
        required
        onStage={(next) => { setStage(next); onStage(next); }}
        onSignIn={onSignIn}
        skin={PHOTO_SKIN}
        frame={(content, actions) => (
          <>
            {content}
            {actions && (
              <>
                {error && kept ? <p className="poster-signup-err" role="alert">{error}</p> : null}
                {error && kept && !plain ? <SaveFailedHelp /> : null}
                <div className="poster-signup-foot poster-signup-pin">
                  {kept ? (
                    <>
                      <button type="button" className="poster-signup-go" data-testid="onboarding-continue" disabled={busy} onClick={onContinue}>
                        {busy ? 'Saving\u2026' : 'Use this photo'}
                      </button>
                      {second(actions)}
                    </>
                  ) : actions}
                  <div className="poster-signup-why">{!photoUrl && (idle || stage === 'refused') ? 'Add a photo to continue.' : null}</div>
                </div>
              </>
            )}
          </>
        )}
      />
    </>
  );
};


const BIO_LABEL = 'A short bio (optional)';
const LINK_LABEL = 'Instagram or other link (optional)';
/** The drawn Bad-link line: shown for every refusal of the link box (client rule or the server's invalid_handle). */
const BAD_LINK_MESSAGE = 'That link does not look right. Paste the full address, starting with https://';

/** Step 9 (spec Bio / Bad-link): today's two boxes and save. A refused web link shows the drawn line, a refused name the server's own words; Skip stays. */
export const PosterBio = ({ bio, link, onBio, onLink, badLink, busy, error, plain, onContinue, onSkip }: StepProps & { bio: string; link: string; onBio: (v: string) => void; onLink: (v: string) => void; badLink: boolean; onSkip: () => void }) => (
  <>
    <Head title="Tell us about you" line="Optional. Skip any time." />
    <textarea className="poster-signup-f" aria-label={BIO_LABEL} placeholder={BIO_LABEL} value={bio} onChange={(e) => onBio(e.target.value)} data-testid="onboarding-bio-input" />
    <input
      type="text"
      inputMode="url"
      autoCapitalize="none"
      autoCorrect="off"
      className="poster-signup-f"
      aria-label={LINK_LABEL}
      placeholder={LINK_LABEL}
      aria-invalid={badLink || undefined}
      value={link}
      onChange={(e) => onLink(e.target.value)}
      data-testid="onboarding-link-input"
    />
    {/* Skip sits in the foot: centred on the pinned button's 354px width, as drawn (spec Bio). */}
    <Foot
      error={badLink && (!error || linkTarget(link) === 'website_url') ? BAD_LINK_MESSAGE : error}
      plain={badLink || plain}
      busy={busy}
      label="Finish"
      goId="onboarding-finish"
      onGo={onContinue}
      after={
        <button type="button" className="poster-signup-q" data-testid="onboarding-skip" disabled={busy} onClick={onSkip}>
          Skip for now
        </button>
      }
    />
  </>
);
