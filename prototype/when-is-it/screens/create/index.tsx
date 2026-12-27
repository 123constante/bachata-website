// MOCKUP ONLY. Create flow "When" step (grid row 4, journey J1), drawn with the real DateSheet copy in views/ and the
// real shell around it. Made-up drafts come from data.ts. Nothing is sent or saved.
import type { ReactNode } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { WhenHost } from './WhenHost';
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

const START: Record<string, () => ReturnType<typeof WHEN.empty>> = {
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

export function render(caseId: string): ReactNode {
  const start = START[caseId] ?? WHEN.empty;
  // The save fails once for this case: Done shows "Not saved", Try again then saves.
  return <SiteFrame><WhenHost key={caseId} start={start()} saveFailsOnce={caseId === 'when-save-error'} /></SiteFrame>;
}

export default { cases, render };
