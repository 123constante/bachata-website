// Two joining questions that read or send by themselves: the city picker and the photo.
import { cloneElement, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { FaceUploader, type FaceStage, type PhotoBackground } from '@/components/profile/FaceUploader';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { cityDraft } from '../draft';
import { JoinErr, JoinGo, JoinQuiet, TeachJoinShell } from './TeachJoinShell';
import { MessageUs } from './JoinScreens';

type City = { id: string; name: string; country?: string };
const WAIT_MS = 300;
const LIMIT = 10;
/** search_cities_any_v1 rows; anything malformed is dropped. */
const toCities = (data: unknown): City[] => (Array.isArray(data) ? data : []).flatMap((r: { city_id?: unknown; city_name?: unknown; country_name?: unknown }) => (
  typeof r?.city_id === 'string' && typeof r?.city_name === 'string' ? [{ id: r.city_id, name: r.city_name, country: typeof r.country_name === 'string' ? r.country_name : undefined }] : []));

type Common = { n?: number | string; busy: boolean; extra?: ReactNode; onBack?: () => void };

/** The typed search and the pick are kept over a reload, for this account only. */
export const TeachCity = ({ n, busy, problem, saved, uid, onSubmit, onBack }: Omit<Common, 'extra'> & { /** What went wrong. again = send the pick once more, the same as Next. */ problem: (again: () => void) => ReactNode; saved: { id: string; name: string } | null; uid: string; onSubmit: (cityId: string) => void }) => {
  const base = saved?.id ?? null;
  const [kept] = useState(() => cityDraft.read(uid, base));
  const [query, setQuery] = useState(kept?.query ?? '');
  const [pick, setPick] = useState<City | null>(kept ? kept.pick : saved);
  const [found, setFound] = useState<City[] | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [wrong, setWrong] = useState(false);
  const change = (q: string, c: City | null) => {
    setQuery(q);
    setPick(c);
    setWrong(false);
    setFound(null);
    cityDraft.write(uid, base, { query: q, pick: c });
  };
  const send = () => (pick ? onSubmit(pick.id) : setWrong(true));
  const choosing = !pick;
  useEffect(() => {
    if (!choosing) return;
    let live = true;
    const t = setTimeout(() => {
      rpcLoose('search_cities_any_v1', { p_query: query.trim(), p_limit: LIMIT }).then(
        (r) => { if (live) setFound(r.error ? 'failed' : toCities(r.data)); },
        () => { if (live) setFound('failed'); },
      );
    }, WAIT_MS);
    return () => { live = false; clearTimeout(t); };
  }, [query, attempt, choosing]);
  // Nothing typed and nothing found is a list that did not load, not "no city".
  const failed = found === 'failed' || (found?.length === 0 && !query.trim());
  const rows = Array.isArray(found) ? found : [];
  return (
    <TeachJoinShell
      bar="About you" n={n} onBack={onBack} big="Where do you live?"
      foot={<><JoinGo onClick={send} disabled={busy}>Next</JoinGo><MessageUs href={dancerMessageUsUrl(ADD_CITY_MESSAGE)} /></>}
    >
      {pick ? (
        <div>
          <p className="tj-lab">City</p>
          <div className="tj-chips">
            <span className="tj-chip" data-testid="teach-city-picked">{pick.name}</span>
            <button type="button" className="tj-chip" disabled={busy} onClick={() => change(query, null)}>Change city</button>
          </div>
        </div>
      ) : (
        <div>
          <label className="tj-label">
            <span>Choose your city</span>
            <input className="tj-f" data-testid="poster-city-search" value={query} maxLength={80} placeholder="Start typing your city" autoComplete="off" enterKeyHint="search" onChange={(e) => change(e.target.value, null)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} />
          </label>
          <p className="tj-small" style={{ marginTop: 4 }}>Tap your city, or type to find it.</p>
          {failed ? (
            <div style={{ marginTop: 10 }}>
              <JoinErr>The city search did not load. Check your connection and try again.</JoinErr>
              <JoinQuiet onClick={() => { setFound(null); setAttempt((a) => a + 1); }}>Try the search again</JoinQuiet>
            </div>
          ) : found === null ? <p className="tj-line" role="status" style={{ marginTop: 10 }}>Searching&hellip;</p>
            : rows.length === 0 ? <p className="tj-line" style={{ marginTop: 10 }}>No city found.</p> : (
              <div className="tj-chips" role="group" aria-label="Your city">
                {rows.map((c) => (
                  <button key={c.id} type="button" className="tj-chip" data-testid="poster-city-row" onClick={() => change(query, { id: c.id, name: c.name })}>
                    {c.country && rows.some((s) => s.id !== c.id && s.name === c.name) ? `${c.name}, ${c.country}` : c.name}
                  </button>
                ))}
              </div>
            )}
        </div>
      )}
      <p className="tj-small">Town not in the list? Pick the nearest city for now. You can change it later.</p>
      <JoinErr>{wrong ? 'Choose your city.' : null}</JoinErr>
      {problem(send)}
    </TeachJoinShell>
  );
};

const SKIN = { primary: { className: 'tj-go' }, second: { className: 'tj-quiet' } };
/** The live uploader (its own check, crop and words) inside the drawn screen. A new photo sends itself and goes on; Next is for one already saved. */
export const TeachPhoto = ({ n, busy, extra, name, photoUrl, send, onSignIn, onStage, onNext, onBack, help }: Common & { name: string; photoUrl: string | null; send: (photo: Blob, background: PhotoBackground) => Promise<void>; onSignIn: () => void; onStage: (stage: FaceStage) => void; onNext: () => void; help: ReactNode }) => {
  const [stage, setStage] = useState<FaceStage>('idle');
  const [wrong, setWrong] = useState(false);
  const idle = stage === 'idle';
  // On a short phone the buttons would sit over a failed-save message: bring it above them.
  useEffect(() => { document.querySelector('[data-testid="face-failure"]')?.scrollIntoView({ block: 'center' }); }, [stage]);
  const first = idle ? { ...(photoUrl ? { face: { name, photo: photoUrl } } : { icon: <>&#128247;</> }), big: 'A photo of your face', line: 'Everyone can see your name, city and photo.' } : {};
  return (
    <FaceUploader
      value={photoUrl} send={send} tone="light" required onSignIn={onSignIn} skin={SKIN}
      onStage={(next) => { setStage(next); setWrong(false); onStage(next); }}
      frame={(content, actions) => (
        <TeachJoinShell
          bar="Your photo" n={n} onBack={onBack} {...first}
          foot={idle ? <><JoinGo onClick={() => (photoUrl ? onNext() : setWrong(true))} disabled={busy}>Next</JoinGo>{help}</> : actions}
        >
          <div className={idle ? 'tj-photo-idle' : undefined}>
            {content}
            {idle && actions ? cloneElement(actions as ReactElement, { kind: 'second', children: photoUrl ? 'Change photo' : '+ Add a photo of your face' }) : null}
          </div>
          <JoinErr>{idle && wrong && !photoUrl ? 'Add a photo of your face.' : null}</JoinErr>
          {idle ? extra : null}
        </TeachJoinShell>
      )}
    />
  );
};
