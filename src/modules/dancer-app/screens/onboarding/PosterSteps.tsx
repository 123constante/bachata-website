import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { APP_HOME_PATH, onboardingEndLabel } from '@/lib/accountRouting';
import type { DanceRole, DancerDelta } from '../../api/types';
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from '../../api/messageUs';
import { ROLE_CHOICES } from './model';
import type { CardProps } from './steps';

/*
 * Sign-up poster steps 2-4 and the finished screen (flags.dancerSignupPoster), spec cases Name, City,
 * No-city-match, Lead and Done. Each saves exactly the key today's card saves for it.
 */

type PosterCardProps = Omit<CardProps, 'tag'>;

/** Error line, Continue pinned to the bottom, and the reason it is disabled (spec .err / .go / .why). */
const Foot = ({ error, busy, disabled, why, label = 'Continue', onGo }: { error?: string | null; busy?: boolean; disabled?: boolean; why?: string | null; label?: string; onGo: () => void }) => (
  <>
    {error ? (
      <p className="poster-signup-err" role="alert" data-testid="onboarding-error">
        {error}
      </p>
    ) : null}
    <div className="poster-signup-foot">
      <button type="button" className="poster-signup-go" data-testid="onboarding-continue" disabled={disabled || busy} aria-busy={busy || undefined} onClick={onGo}>
        {busy ? 'Saving\u2026' : label}
      </button>
      <div className="poster-signup-why" data-testid="onboarding-why">
        {disabled ? why : null}
      </div>
    </div>
  </>
);

const Head = ({ title, line }: { title: ReactNode; line: ReactNode }) => (
  <>
    <h1>{title}</h1>
    <p>{line}</p>
  </>
);

/** Step 2: first name only. A stored display_name is never sent, so never cleared. */
export const PosterName = ({ profile, busy, error, onSubmit }: PosterCardProps) => {
  const [first, setFirst] = useState(profile.first_name ?? '');
  const ready = first.trim() !== '';
  const submit = () => {
    if (ready && !busy) onSubmit({ first_name: first.trim() });
  };
  const onEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    submit();
  };
  return (
    <>
      <Head title="What do we call you?" line="Your first name is enough." />
      <input id="ob-first" className="poster-signup-f" aria-label="First name" autoComplete="given-name" enterKeyHint="next" value={first} onChange={(e) => setFirst(e.target.value)} onKeyDown={onEnter} />
      <Foot error={error} busy={busy} disabled={!ready} why="Enter your first name to continue." onGo={submit} />
    </>
  );
};

type City = { id: string; name: string };
type Search = { state: 'loading' } | { state: 'failed' } | { state: 'ok'; rows: City[] };

const SEARCH_LIMIT = 5;
const DEBOUNCE_MS = 300;

/** search_cities_any_v1 rows -> {id, name}; anything malformed is dropped. */
const toCities = (data: unknown): City[] =>
  (Array.isArray(data) ? data : []).flatMap((r: { city_id?: unknown; city_name?: unknown }) => (typeof r?.city_id === 'string' && typeof r?.city_name === 'string' ? [{ id: r.city_id, name: r.city_name }] : []));

const addCityUrl = dancerMessageUsUrl(ADD_CITY_MESSAGE);

/** Step 3: inline search, rows as drawn. Typing never clears the pick; a failed search is not "no match". */
export const PosterCity = ({ profile, busy, error, onSubmit }: PosterCardProps) => {
  const [query, setQuery] = useState('');
  const [pick, setPick] = useState<City | null>(profile.based_city_id ? { id: profile.based_city_id, name: profile.city_name ?? 'Your city' } : null);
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
  const submit = () => {
    if (pick && !busy) onSubmit({ based_city_id: pick.id });
  };
  return (
    <>
      <Head title="Where do you dance?" line="Every city is open. Type to search." />
      <input className="poster-signup-f" aria-label="Search for your city" data-testid="poster-city-search" autoComplete="off" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
      <div role="radiogroup" aria-label="Your city">
        {shown.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={pick?.id === c.id} className="poster-signup-o" data-testid="poster-city-row" onClick={() => setPick(c)}>
            {c.name}
          </button>
        ))}
      </div>
      {search.state === 'failed' ? (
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
        <a className="poster-signup-o" data-testid="poster-city-nomatch" href={addCityUrl} target="_blank" rel="noopener noreferrer">
          No match. Message us and we add your city
        </a>
      ) : search.state === 'ok' ? (
        <a className="poster-signup-q" data-testid="poster-city-ask" href={addCityUrl} target="_blank" rel="noopener noreferrer">
          Not listed? Message us and we add your city
        </a>
      ) : null}
      <Foot error={error} busy={busy} disabled={!pick} why="Pick your city from the list to continue." onGo={submit} />
    </>
  );
};

/** Step 4: the three drawn options, saved as today's ROLE_CHOICES values. */
export const PosterLead = ({ profile, busy, error, onSubmit }: PosterCardProps) => {
  const [role, setRole] = useState<DanceRole | null>(profile.dance_role);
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
      <Foot error={error} busy={busy} disabled={!role} why="Pick Leader, Follower or Both to continue." onGo={submit} />
    </>
  );
};

/** Finished screen (spec Done, any city). No timer: the button leaves; it says Home only when it goes Home. */
export const PosterDone = ({ end, onDone }: { end: string; onDone: () => void }) => (
  <>
    <Head title={'You\u2019re in! \u{1F389}'} line="Welcome to the bachata scene." />
    <p>Next: make your profile shine.</p>
    <Foot label={end === APP_HOME_PATH ? 'Go to my Home' : onboardingEndLabel(end)} onGo={onDone} />
  </>
);
