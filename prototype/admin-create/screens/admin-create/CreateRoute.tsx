// MOCKUP ONLY. Route `create` for an admin: "Who is it for?" first, then the REAL create steps with "For X".
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CreateStepsV2 } from '@/modules/organiser/p3/new/CreateStepsV2';
import { DRAFT_STORE_KEY, blankCreate, buildableKind, changeKind, parseStoredDraft, type CreateKind } from '@/modules/organiser/p3/new/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { WhatAndWhen } from './WhatAndWhen';
import { WhoIsItFor, type WhoState } from './WhoIsItFor';
import { ForContext } from './forStore';
import { PAGES, type Scene } from './data';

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
  // Every 2 weeks is the weekly kind with its repeat rule set to 2; what is already typed stays.
  const next = (k: CreateKind, weeksApart: 1 | 2) => {
    if (k === 'weekly') {
      const kept = parseStoredDraft(sessionStorage.getItem(DRAFT_STORE_KEY));
      const base = kept ? changeKind(kept, k) : blankCreate(k);
      sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...base, repeat: { ...base.repeat, interval: weeksApart } }));
    }
    navigate(`${P3_PATHS.createStep('form', k, page!.id)}&step=2`);
  };
  const state: WhoState = scene.who === 'loading' ? { s: 'loading' }
    : scene.who === 'error' ? { s: 'error', onRetry: () => undefined }
    : { s: 'ready', pages: scene.who === 'one' ? PAGES.slice(0, 1) : scene.who === 'no-own' ? PAGES.filter((p) => !p.mine) : PAGES };
  if (!page) return <WhoIsItFor state={state} onPick={pick} />;
  const kind = params.get('at') === 'form' ? buildableKind(params.get('kind')) : null;
  // role is deliberately not owner/manager in the drawing, so no early draft is written
  const organiser = { id: page.id, name: page.name, slug: null, avatar_url: page.photo, city_id: null, lifecycle_status: 'live', role: 'viewer', latest_decision: null, series: [] } as unknown as HomeOrganiser;
  return (
    <ForContext.Provider value={{ name: page.name, error: scene.error ?? null, onChange: () => navigate(P3_PATHS.create, { state: { from: location.search } }) }}>
      {kind
        ? <CreateStepsV2 key={`${kind.kind}|${organiser.id}`} kind={kind} organiser={organiser} pageCount={1} />
        : <WhatAndWhen onNext={next} />}
    </ForContext.Provider>
  );
}
