// MOCKUP ONLY. The create page with the When sheet open, drawn with the REAL create page (NewNightPage, the component the
// create route renders when organiserMatchCreate is on: CreateFlow.tsx:681) with made-up drafts. Only the When sheet
// comes from views/sheetsNameDate.tsx (the three-answer copy, swapped in by the harness). Nothing is sent or saved:
// the drafts are seeded into the page's own session store, and Go live has no server to answer it.
import type { ReactNode } from 'react';
import '@/modules/organiser/p3/new/create.css';
import { NewNightPage } from '@/modules/organiser/p3/new/NewNightPage';
import { DRAFT_STORE_KEY, kindInfo, type CreateDraft } from '@/modules/organiser/p3/new/model';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { SiteFrame } from '../../shared/Frame';
import { whenSaveTest } from './views/sheetsNameDate';
import { WHEN } from './data';

export const cases: { id: string; label: string }[] = [
  { id: 'when-empty', label: 'Create When: no date yet' },
  { id: 'when-one-night', label: 'Create When: one night (I pick the dates)' },
  { id: 'when-many-dates', label: 'Create When: many dates (I pick the dates)' },
  { id: 'when-every-week', label: 'Create When: every week' },
  { id: 'when-every-month', label: 'Create When: every month' },
  { id: 'when-switch-to-month', label: 'Create When: switch week to month' },
  { id: 'when-saved-closes', label: 'Create When: Done saves and closes' },
  { id: 'when-save-error', label: 'Create When: save failed, choices stay' },
  { id: 'when-past-date', label: 'Create When: first date in the past' },
  { id: 'when-flyer-start', label: 'Create When: started from a flyer' },
];

const START: Record<string, () => CreateDraft> = {
  'when-empty': WHEN.empty,
  'when-one-night': WHEN.oneNight,
  'when-many-dates': WHEN.manyDates,
  'when-every-week': WHEN.everyWeek,
  'when-every-month': WHEN.everyMonth,
  'when-switch-to-month': WHEN.everyWeek,
  'when-saved-closes': WHEN.oneNight,
  'when-save-error': WHEN.oneNight,
  'when-past-date': WHEN.past,
  'when-flyer-start': WHEN.flyer,
};

// Made-up organiser page. Only the fields the create page reads.
const ORGANISER: HomeOrganiser = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Example Dance Page',
  slug: 'example-dance-page',
  avatar_url: null,
  city_id: null,
  lifecycle_status: 'live',
  role: 'owner',
  latest_decision: null,
  series: [],
};

export function render(caseId: string): ReactNode {
  const draft = (START[caseId] ?? WHEN.empty)();
  // The page starts from this draft, as it does after a reload (bootDraft reads the session store).
  window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(draft));
  // The When sheet's Done fails once for this case: "Not saved", Try again then saves.
  whenSaveTest.failNext = caseId === 'when-save-error';
  const kind = kindInfo(draft.kind)!;
  return (
    <SiteFrame>
      <div className="p3-theme p3-frame" data-testid="p3-shell">
        <NewNightPage key={caseId} kind={kind} organiser={ORGANISER} pageCount={1} />
      </div>
    </SiteFrame>
  );
}

export default { cases, render };
