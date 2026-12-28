// MOCKUP ONLY. Route `create` for an admin: "Who is it for?" first, then the REAL create steps with "For X".
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CreateStepsV2 } from '@/modules/organiser/p3/new/CreateStepsV2';
import { DRAFT_STORE_KEY, blankCreate, buildableKind, changeKind, parseStoredDraft, type CreateDraft } from '@/modules/organiser/p3/new/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { WhatAndWhen, kindFor, type Answers, type Every, type How } from './WhatAndWhen';
import { useState } from 'react';
import { Shell } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
import { useLondonToday } from '@/hooks/useLondonToday';
import { WhoIsItFor, type WhoState } from './WhoIsItFor';
import { ForContext } from './forStore';
import { PAGES, type Scene } from './data';

const storedAnswers = () => parseStoredDraft(sessionStorage.getItem(DRAFT_STORE_KEY));

/** "How often?", read back from the draft, so Back and a reload show what was picked. */
function answersOf(d: CreateDraft | null): Answers {
  if (!d) return { how: null, every: null };
  if (d.kind === 'weekly') return { how: 'repeats', every: d.repeat.interval === 2 ? 'fortnight' : 'week' };
  if (d.kind === 'monthly') return { how: 'repeats', every: 'month' };
  return { how: d.kind === 'other_dates' ? 'dates' : 'once', every: null };
}

/** No class or party is picked here: step 2 adds them. Sessions already added are kept. */
function saveAnswers({ how, every }: { how: How; every: Every }) {
  const kind = kindFor(how, every);
  const kept = storedAnswers();
  const base = kept ? changeKind(kept, kind) : blankCreate(kind);
  const repeat = kind === 'weekly' ? { ...base.repeat, interval: every === 'fortnight' ? 2 : 1 } : base.repeat;
  sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...base, sessions: kept?.sessions ?? [], repeat }));
  return kind;
}

export function CreateRoute({ scene }: { scene: Scene }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const page = PAGES.find((p) => p.id === params.get('o') && p.live);
  const pick = (id: string) => {
    if (!from) { navigate(P3_PATHS.createFor(id)); return; }
    const next = new URLSearchParams(from);
    next.set('o', id);
    navigate(`${P3_PATHS.create}?${next}`, { replace: true });
  };
  const today = useLondonToday();
  const [flyer, setFlyer] = useState(false);
  const state: WhoState = scene.who === 'loading' ? { s: 'loading' }
    : scene.who === 'error' ? { s: 'error', onRetry: () => undefined }
    : { s: 'ready', pages: scene.who === 'one' ? PAGES.slice(0, 1) : scene.who === 'no-own' ? PAGES.filter((p) => !p.mine) : PAGES };
  if (!page) return <WhoIsItFor state={state} onPick={pick} />;
  // step 1 is the two questions, also when Back returns to it from step 2
  const kind = params.get('at') === 'form' && params.get('step') !== '1' ? buildableKind(params.get('kind')) : null;
  const kept = storedAnswers();
  // role is deliberately not owner/manager in the drawing, so no early draft is written
  const organiser = { id: page.id, name: page.name, slug: null, avatar_url: page.photo, city_id: null, lifecycle_status: 'live', role: 'viewer', latest_decision: null, series: [] } as unknown as HomeOrganiser;
  return (
    <ForContext.Provider value={{ name: page.name, error: scene.error ?? null, onChange: () => navigate(P3_PATHS.create, { state: { from: location.search } }) }}>
      {kind
        ? <CreateStepsV2 key={`${kind.kind}|${organiser.id}`} kind={kind} organiser={organiser} pageCount={1} />
        : flyer
          ? <Shell title="Start from a flyer" small="New event · step 1 of 4" back={{ to: P3_PATHS.events, label: 'Cancel' }} testId="p3-new-kind">
              <FlyerStart today={today} organiserId={organiser.id} pageCount={1} onBlank={() => setFlyer(false)} />
            </Shell>
          : <WhatAndWhen initial={answersOf(kept)} onFlyer={() => setFlyer(true)}
              onNext={(a) => navigate(`${P3_PATHS.createStep('form', saveAnswers(a), organiser.id)}&step=2`)} />}
    </ForContext.Provider>
  );
}
