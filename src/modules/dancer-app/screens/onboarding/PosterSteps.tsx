import { cloneElement, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { FaceUploader, type FaceStage } from '@/components/profile/FaceUploader';
import './photoStep.css';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { flags } from '@/lib/featureFlags';
import { APP_HOME_PATH, onboardingEndLabel } from '@/lib/accountRouting';
import { ladderRows } from '@/lib/yearsDancing';
import { BUYER_ROLES, type BuyerRole, type DanceRole, type DancerDelta } from '../../api/types';
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from '../../api/messageUs';
import { ROLE_CHOICES } from './model';
import { PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, POSTER_STEPS, ROLE_ROW_TEXT, PARTNER_ROLES_V3, PARTNER_YEARS_V3, type PartnerDraftV3 } from './modelV3';
import { useLazy } from './useLazy';
import { useBuyerFirstName } from './useBuyerFirstName';
import { linkTarget } from './bioModel';
import { readPosterDraft, writePosterDraft } from './posterDraft';
import type { CardProps } from './steps';
import { cleanFirstName, firstNameProblem, firstNameState } from '@/modules/dancer-app/firstNameRule';
import { FirstNameField } from '@/modules/dancer-app/FirstNameField';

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

/**
 * Error line, Continue pinned to the bottom, and the reason it is disabled (spec .err / .go / .why).
 * A shown error is a SAVE error (spec Save-failed): WhatsApp button under it and the main button reads "Try again".
 * plain = a validation or bad-link line: its own look, no WhatsApp button, the label unchanged.
 */
const Foot = ({ error, plain, busy, disabled, why, label = 'Continue', id = 'onboarding', goId, onGo, after, soft }: { /** Looks off, but a tap still gets an answer by the box. */ soft?: boolean; after?: ReactNode; error?: string | null; plain?: boolean; busy?: boolean; disabled?: boolean; why?: string | null; label?: string; id?: string; goId?: string; onGo: () => void }) => (
  <>
    {error ? (
      <p className="poster-signup-err" role="alert" data-testid={`${id}-error`}>
        {error}
      </p>
    ) : null}
    {error && !plain ? <SaveFailedHelp /> : null}
    <div className="poster-signup-foot">
      <button type="button" className="poster-signup-go" data-testid={goId ?? `${id}-continue`} disabled={(disabled && !soft) || busy} aria-disabled={(soft && disabled) || undefined} onMouseDown={soft ? (e) => e.preventDefault() : undefined} aria-busy={busy || undefined} onClick={onGo}>
        {busy ? 'Saving\u2026' : error && !plain ? 'Try again' : label}
      </button>
      <div className="poster-signup-why" data-testid={`${id}-why`}>
        {disabled && !soft ? why : null}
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
export const PosterName = ({ profile, busy, error, plain, onSubmit, draftUser }: PosterCardProps) => {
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
    typed.current = true;
    setTried(false);
    setFirstState(v);
    writePosterDraft(draftUser, 'name', { first: v }, profile.first_name);
  };
  const ready = firstNameProblem(first) === null;
  const [tried, setTried] = useState(false);
  const saved = cleanFirstName(profile.first_name ?? '');
  const refused = firstNameState(saved).kind === 'short';
  const submit = () => {
    if (!ready) return setTried(true);
    if (!busy) onSubmit({ first_name: cleanFirstName(first) });
  };
  return (
    <>
      {prefilled ? <Head title="Is this your name?" line="From your payment. Change it if it is wrong." /> : refused ? <Head title="Type your full first name" line={<>Your name is saved as <span className="nr-saved">&ldquo;{saved}&rdquo;</span>. Names now need 3 letters or more.</>} /> : <Head title="What do we call you?" line="Your first name is enough." />}
      <FirstNameField id="ob-first" look="poster" value={first} tried={tried} onChange={setFirst} onEnter={submit} quietText="At least 3 letters." />
      <Foot soft error={error} plain={plain} busy={busy} disabled={!ready} onGo={submit} />
    </>
  );
};

type City = { id: string; name: string };
type Search = { state: 'loading' } | { state: 'failed' } | { state: 'ok'; rows: City[] };

const SEARCH_LIMIT = 5;
const STYLES_WAIT_MS = 4000;
const DEBOUNCE_MS = 300;

/** search_cities_any_v1 rows -> {id, name}; anything malformed is dropped. */
const toCities = (data: unknown): City[] =>
  (Array.isArray(data) ? data : []).flatMap((r: { city_id?: unknown; city_name?: unknown }) => (typeof r?.city_id === 'string' && typeof r?.city_name === 'string' ? [{ id: r.city_id, name: r.city_name }] : []));

const addCityUrl = dancerMessageUsUrl(ADD_CITY_MESSAGE);

/** Step 3: inline search, rows as drawn. Typing never clears the pick; a failed search is not "no match". */
export const PosterCity = ({ profile, busy, error, plain, onSubmit, draftUser, notes }: PosterCardProps & { notes?: ReactNode }) => {
  // A kept draft (typed search and pick) wins over the saved city.
  const [draft] = useState(() => readPosterDraft(draftUser, 'city', profile.based_city_id));
  const [query, setQueryState] = useState(draft?.query ?? '');
  const [pick, setPickState] = useState<City | null>(draft ? draft.pick : profile.based_city_id ? { id: profile.based_city_id, name: profile.city_name ?? 'Your city' } : null);
  const setQuery = (q: string) => {
    setQueryState(q);
    writePosterDraft(draftUser, 'city', { query: q, pick }, profile.based_city_id);
  };
  const setPick = (c: City) => {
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
            {c.name}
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

/** Step 4: the three drawn options, saved as today's ROLE_CHOICES values. */
export const PosterLead = ({ profile, busy, error, plain, onSubmit, draftUser }: PosterCardProps) => {
  const [role, setRoleState] = useState<DanceRole | null>(() => readPosterDraft(draftUser, 'lead', profile.dance_role) ?? profile.dance_role);
  const setRole = (r: DanceRole) => {
    setRoleState(r);
    writePosterDraft(draftUser, 'lead', r, profile.dance_role);
  };
  const submit = () => {
    if (role && !busy) onSubmit({ dance_role: role } satisfies DancerDelta);
  };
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

/** Finished screen (spec Done, any city). No timer: the button leaves; it says Home only when it goes Home. */
export const PosterDone = ({ end, city, onDone }: { end: string; city?: string | null; onDone: () => void }) => (
  <>
    <Head title={'You\u2019re in! \u{1F389}'} line={city ? `Welcome to the ${city} bachata scene.` : 'Welcome to the bachata scene.'} />
    <p>Next: make your profile shine.</p>
    <Foot label={end === APP_HOME_PATH ? 'Go to my Home' : onboardingEndLabel(end)} onGo={onDone} />
  </>
);

type StepProps = { busy?: boolean; error?: string | null; plain?: boolean; onContinue: () => void };

/** Step 5: pill chips from the live FAVORITE_STYLE_OPTIONS (lazy, as today's card), saved as favorite_styles. A stored style off the list stays shown. */
export const PosterStyles = ({ picked, onToggle, busy, error, plain, onContinue }: StepProps & { picked: readonly string[]; onToggle: (s: string) => void }) => {
  const [attempt, setAttempt] = useState(0);
  const list: readonly string[] = useLazy(() => import('@/components/profile/dancerConstants'), attempt)?.FAVORITE_STYLE_OPTIONS ?? [];
  const [lateAttempt, setLateAttempt] = useState(-1);
  const late = lateAttempt === attempt;
  useEffect(() => {
    const t = setTimeout(() => setLateAttempt(attempt), STYLES_WAIT_MS);
    return () => clearTimeout(t);
  }, [attempt]);
  const shown = list.length ? [...list, ...picked.filter((s) => !list.includes(s))] : [];
  return (
    <>
      <Head title="Which styles do you dance?" line="Pick at least one." />
      <div className="poster-signup-chips" role="group" aria-label="Styles you dance">
        {shown.map((s) => (
          <button key={s} type="button" aria-pressed={picked.includes(s)} className="poster-signup-o" data-testid="poster-style" onClick={() => onToggle(s)}>
            {s}
          </button>
        ))}
      </div>
      {!list.length && !late ? (
        <p className="poster-signup-q" aria-busy="true">
          Loading&hellip;
        </p>
      ) : null}
      {!list.length && late ? (
        <>
          <p className="poster-signup-err" role="alert" data-testid="poster-styles-failed">
            The styles did not load. Check your connection and try again.
          </p>
          <button type="button" className="poster-signup-q" data-testid="poster-styles-retry" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </>
      ) : null}
      <Foot error={error} plain={plain} busy={busy} disabled={picked.length === 0} why="Pick at least one style to continue." onGo={onContinue} />
    </>
  );
};

/** Step 6 rows: this many years back are one tap; earlier years are picked from one list. */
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

/** Spec Back-again: a reload or return mid-flow says where the person was before the question shows again. */
export const PosterBackAgain = ({ n, onGo }: { n: number; onGo: () => void }) => (
  <>
    <Head title="Welcome back" line={`Your answers are saved. You were on question ${n} of ${POSTER_STEPS.length}.`} />
    <Foot label="Carry on where I was" goId="poster-back-again-go" onGo={onGo} />
  </>
);

/** Step 1 (spec Roles-once): one tall row per role, pick all that fit; saved as buyer_roles. */
export const PosterRoles = ({ picked, onToggle, busy, error, plain, onContinue }: StepProps & { picked: readonly BuyerRole[]; onToggle: (r: BuyerRole) => void }) => (
  <>
    <Head title={'Who\u2019s hitting the floor?'} line="Pick all that fit. Change anytime." />
    <div role="group" aria-label="Who you are">
      {BUYER_ROLES.map((r) => (
        <button key={r} type="button" role="checkbox" aria-checked={picked.includes(r)} className="poster-signup-o poster-signup-role" data-testid={`onboarding-role-${r}`} onClick={() => onToggle(r)}>
          {ROLE_ROW_TEXT[r].title}
          <small>{ROLE_ROW_TEXT[r].sub}</small>
        </button>
      ))}
    </div>
    <Foot error={error} plain={plain} busy={busy} disabled={picked.length === 0} why="Pick at least one to continue." onGo={onContinue} />
  </>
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

/**
 * Step 8 (P772): the shared uploader runs inside the step. One tap opens the picker; one "Use this photo"
 * saves and moves on. A photo already saved (claimed profile) is shown with "Use this photo" and no save.
 */
export const PosterPhoto = ({ photoUrl, send, onSignIn, onStage, busy, error, plain, onContinue }: StepProps & { photoUrl: string | null; send: (photo: Blob) => Promise<void>; onSignIn: () => void; onStage: (stage: FaceStage) => void }) => {
  const [stage, setStage] = useState<FaceStage>('idle');
  const idle = stage === 'idle';
  const kept = idle && Boolean(photoUrl);
  // On a short phone the pinned buttons would cover a failed-save message: bring it above them.
  useEffect(() => {
    document.querySelector('[data-testid="face-failure"]')?.scrollIntoView({ block: 'center' });
  }, [stage]);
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
                      {cloneElement(actions as ReactElement, { kind: 'second', children: 'Choose another photo' })}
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
