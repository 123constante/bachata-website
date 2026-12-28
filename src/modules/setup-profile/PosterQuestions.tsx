import { useEffect, useRef } from 'react';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { DANCE_ROLE_OPTIONS } from '@/lib/auth-otp-routing';
import type { ProfileField } from '@/lib/profileCompletion';
import {
  CITY_REQUESTED_NOTE,
  CITY_REQUEST_FAILED,
  CITY_SEARCH_FAILED,
} from '@/modules/organiser/home/onboarding/dancer4/dancer4Model';
import {
  Dancer4Gate,
  toCityPick,
  useCityStep,
  useDancer4Questions,
  type Dancer4FlowProps,
} from '@/modules/organiser/home/onboarding/dancer4/Dancer4Flow';
import './setupProfile.css';

export interface PosterQuestionsProps extends Dancer4FlowProps {
  /** Back on question 1 (arrow or browser Back). */
  onBackFromFirst: () => void;
  /** The profile is complete and our history entries are being taken away: keep this on screen until onDone. */
  onLeaving?: () => void;
}

/** `spq` numbers the entries these questions pushed, a reload's included (as `smq` does for the next questions). */
const entryNo = (): number | null => {
  const n = (window.history.state as { spq?: unknown } | null)?.spq;
  return typeof n === 'number' ? n : null;
};
const pushEntry = () => window.history.pushState({ spq: (entryNo() ?? -1) + 1 }, '');

/** Takes away the entries still behind us (Back already consumed the others). Resolves once the browser has moved. */
const unwindEntries = () => new Promise<void>((resolve) => {
  const n = entryNo();
  if (n === null) { resolve(); return; }
  const done = () => { clearTimeout(timer); window.removeEventListener('popstate', done); resolve(); };
  const timer = setTimeout(done, 500);
  window.addEventListener('popstate', done);
  window.history.go(-(n + 1));
});

const ARROW = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

/** The words each question puts under its off button (name and photo are the SPEC's; the rest follow the same shape). */
const POSTER_COPY: Record<ProfileField, { title: string; lead: string; reason: string }> = {
  first_name: { title: 'What do we call you?', lead: 'Your first name is enough.', reason: 'Enter your first name to continue.' },
  based_city_id: { title: 'Where do you dance?', lead: 'Every city is open. Type to search.', reason: 'Pick your city to continue.' },
  dance_role: { title: 'Lead, follow, or both?', lead: 'Helps partners find you.', reason: 'Pick one to continue.' },
  avatar_url: { title: 'Add your photo', lead: 'So dancers know it\u2019s you.', reason: 'Add a photo to continue.' },
};

/** The poster look of the Dancer 4 questions: the same logic (useDancer4Questions), new markup. */
export function PosterQuestions(props: PosterQuestionsProps) {
  const { onBackFromFirst, onLeaving, ...flow } = props;
  return <Dancer4Gate {...flow}>{(p) => <Questions {...p} onBackFromFirst={onBackFromFirst} onLeaving={onLeaving} />}</Dancer4Gate>;
}

function Questions({ onBackFromFirst, onLeaving, ...flowProps }: PosterQuestionsProps) {
  const unwinding = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  // The last re-check said complete: unwind BEFORE the flow hears it, so nothing navigates while history is moving.
  const refetch = async () => {
    const at = live.current.idx;
    const fresh = await flowProps.refetch();
    if (fresh.status !== 'complete' || !mounted.current || live.current.idx !== at) return fresh;
    if (!unwinding.current) { onLeaving?.(); unwinding.current = unwindEntries(); }
    await unwinding.current;
    return fresh;
  };
  const q = useDancer4Questions({ ...flowProps, refetch });
  const { idx, setIdx, total, answers, set, field, error, setError, saving, photoBusy, setPhotoBusy, reason, firstName } = q;
  const city = useCityStep(q.setCityRequested);
  const tapped = useRef(false);

  // Browser Back = the arrow: one history entry per question, so Back steps question by question.
  const live = useRef({ idx, photoBusy, onBackFromFirst });
  live.current = { idx, photoBusy, onBackFromFirst };
  useEffect(() => {
    mounted.current = true;
    pushEntry();
    const onPop = () => {
      if (unwinding.current) return; // our own unwind, not a Back
      const cur = live.current;
      if (cur.photoBusy) { pushEntry(); return; }
      if (cur.idx > 0) { setError(null); setIdx(cur.idx - 1); }
      else cur.onBackFromFirst();
    };
    window.addEventListener('popstate', onPop);
    return () => { mounted.current = false; window.removeEventListener('popstate', onPop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastIdx = useRef(idx);
  useEffect(() => {
    if (idx > lastIdx.current) pushEntry();
    lastIdx.current = idx;
  }, [idx]);

  if (!field) {
    return (
      <main className="spf pq" data-testid="poster-finalising" role="status">
        <p className="lead">{error ?? 'Saving\u2026'}</p>
        <div className="sp" />
        {error && <button type="button" className="go" onClick={q.retry} disabled={saving}>Try again</button>}
      </main>
    );
  }

  const copy = POSTER_COPY[field];
  const off = reason !== null || saving || photoBusy;
  const inHand = field === 'avatar_url' && photoBusy;
  const shownReason = reason === null ? null : (field === 'based_city_id' && q.cityRequested) || (field === 'first_name' && answers.first_name.trim()) ? reason : copy.reason;
  const submit = async () => {
    if (off || tapped.current) return;
    tapped.current = true;
    try { await q.next(); } finally { tapped.current = false; }
  };
  const back = () => { if (!photoBusy && !unwinding.current) window.history.back(); };

  const pickCity = (c: { id: string; name: string }) => { q.setCity(c); set('based_city_id', c.id); };
  const cityRow = (c: Parameters<typeof toCityPick>[0]) => {
    const pick = toCityPick(c);
    const on = answers.based_city_id === pick.id;
    return <button key={pick.id} type="button" className={on ? 'f sel' : 'f'} aria-pressed={on} onClick={() => pickCity(pick)}>{pick.name}</button>;
  };

  return (
    <form className="spf pq" data-testid="poster-questions" data-step={field} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="top row2">
        <button type="button" className="bk" aria-label="Back" disabled={photoBusy} onClick={back}>{ARROW}</button>
        <span className="n" data-testid="poster-count">{idx + 1} of {total}</span>
      </div>
      <h1>{copy.title}</h1>
      <p className="lead">{copy.lead}</p>

      {field === 'first_name' && (
        <input className="f" autoFocus autoComplete="given-name" aria-label="First name" placeholder="First name" value={answers.first_name} onChange={(e) => set('first_name', e.target.value)} />
      )}

      {field === 'based_city_id' && (
        <>
          <input className="f" type="search" autoComplete="off" aria-label="Search your city" placeholder="Search your city" value={city.query} onChange={(e) => city.setQuery(e.target.value)} />
          <div className="scroll" data-testid="poster-city-list">
            {city.searching && city.hits.isError && <p role="alert" className="err">{CITY_SEARCH_FAILED}</p>}
            {(city.searching ? (city.hits.data ?? []) : city.chips).map(cityRow)}
            {city.settledNoHits && <p className="why">No city found.</p>}
            {city.asking && (
              <div className="ask" data-testid="poster-city-request">
                <input className="f" aria-label="Your city" placeholder="Your city" value={city.requestName} onChange={(e) => city.setRequestName(e.target.value)} />
                {city.requestError && <p role="alert" className="err">{CITY_REQUEST_FAILED}</p>}
                <button type="button" className="go" disabled={!city.cleanName || city.sending} onClick={() => void city.sendRequest()}>{city.sending ? 'Sending\u2026' : 'Send request'}</button>
                {!city.cleanName && <p className="why">Type the name of your city</p>}
              </div>
            )}
            {q.cityRequested && <p role="status" className="why" data-testid="poster-city-requested"><b>{q.cityRequested}</b> {CITY_REQUESTED_NOTE}</p>}
          </div>
        </>
      )}

      {field === 'dance_role' && (
        <div role="radiogroup" aria-label="Dance role">
          {DANCE_ROLE_OPTIONS.map((o) => {
            const on = answers.dance_role === o.value;
            return <button key={o.value} type="button" role="radio" aria-checked={on} className={on ? 'f sel' : 'f'} onClick={() => set('dance_role', o.value)}>{o.label}</button>;
          })}
        </div>
      )}

      {field === 'avatar_url' && (
        <div className="photo-up" style={{ padding: '0 4px 6px 0' }}>
          <AvatarUpload circle required value={answers.avatar_url} onChange={(url) => set('avatar_url', url)} onBusyChange={setPhotoBusy} userId={q.profileId} name={firstName} />
        </div>
      )}

      {field !== 'based_city_id' && field !== 'avatar_url' && <div className="sp" />}
      {field === 'based_city_id' && !city.asking && (
        <button type="button" className="why ask-link" onClick={() => { city.setAsking(true); city.setRequestName(city.query.trim()); }}>Not listed? Message us and we add your city</button>
      )}
      {error && <p role="alert" className="err" data-testid="poster-error">{error}</p>}
      {/* A photo in hand (moving, checking, confirming, saving): its own buttons are the only way on, so Continue steps aside. */}
      {!inHand && (
        <button type="submit" className={off ? 'go off' : 'go'} disabled={off} aria-describedby={shownReason ? 'poster-reason' : undefined}>
          {saving ? 'Saving\u2026' : 'Continue'}
        </button>
      )}
      {!inHand && shownReason && <p id="poster-reason" className="why" data-testid="poster-reason">{shownReason}</p>}
    </form>
  );
}
