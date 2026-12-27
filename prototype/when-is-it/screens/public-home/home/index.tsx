// MOCKUP ONLY. Organiser Home and My events (grid row 6): the real R4Shell with the real R4Home / R4Events inside,
// fed made-up organiser_home_v1 data (data.ts). The "When is your next one?" prompt itself is in views/ (copies of the
// real R4HomeV2 / R4EventsV2 with one NEW block each); the harness must swap those in (see the report).
import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { R4Home } from '@/modules/organiser/p3/r4/R4Home';
import { R4Events } from '@/modules/organiser/p3/r4/R4Events';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { setHomeCase, type HomeCase } from './data';

export const cases: { id: string; label: string }[] = [
  { id: 'home-empty', label: 'Home prompt: event made with no dates yet' },
  { id: 'home-one', label: 'Home prompt: one event, no dates coming' },
  { id: 'home-many', label: 'Home prompt: two events with no dates, one with dates' },
  { id: 'home-past', label: 'Home prompt: last picked night has passed' },
  { id: 'home-cancelled', label: 'Home prompt: only coming night is cancelled' },
  // My events list: the same prompt, from views/R4EventsV2.tsx.
  { id: 'events-none', label: 'My events prompt: one event, no dates coming' },
  { id: 'events-many', label: 'My events prompt: two events, one with dates' },
];

export function render(caseId: string): ReactNode {
  setHomeCase(caseId as HomeCase);
  const events = caseId.startsWith('events-');
  const path = events ? P3_PATHS.events : P3_PATHS.home;
  return (
    <Routes location={{ pathname: path, search: '', hash: '', state: null, key: caseId }}>
      <Route path={path} element={<R4Shell />}>
        <Route index element={events ? <R4Events /> : <R4Home />} />
      </Route>
    </Routes>
  );
}

export default { cases, render };
