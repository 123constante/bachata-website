// MOCKUP ONLY. The archived event page inside the REAL organiser shell, with the real site header and footer around it.
import { useState, type ReactNode } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { eventPageOf } from '@/modules/organiser/p3/data/eventPage';
import { londonTodayKey } from '@/lib/londonDate';
import '../admin-editor/answers';
import { ArchivedAdmin, type RestoreStep } from './ArchivedAdmin';
import { ARCHIVED, seriesIdOf, type Case } from './data';

function Scene({ c }: { c: Case }) {
  const { seriesId } = useParams<{ seriesId: string }>();
  const ws = useEventWorkspace(seriesId);
  const [step, setStep] = useState<RestoreStep>(c.step);
  if (!ws.data) return <p style={{ padding: 24 }}>Loading the event&hellip;</p>;
  return (
    <ArchivedAdmin v={{ ...eventPageOf(ws.data, londonTodayKey()), kindWord: 'Social' }} ws={ws.data} who="Ada Demo Crew" place="Demo Hall" canRestore={c.canRestore}
      step={step} onStep={setStep}
      onRestore={() => setStep({ kind: 'done', result: { lastNight: 'Sat 14 Nov', happened: 12, neverRan: 2, comingCancelled: 3 } })} />
  );
}

export const cases = ARCHIVED.map((c) => ({ id: c.id, label: c.label }));

export function entry(caseId: string): string {
  return `/account/p3/events/${seriesIdOf(caseId)}`;
}

export function render(caseId: string): ReactNode {
  const c = ARCHIVED.find((x) => x.id === caseId);
  if (!c) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  return (
    <SiteFrame>
      <Routes>
        <Route path="/account/p3" element={<R4Shell />}>
          <Route path="events/:seriesId" element={<Scene c={c} />} />
        </Route>
        <Route path="*" element={<p style={{ padding: 24 }}>Left the drawing.</p>} />
      </Routes>
    </SiteFrame>
  );
}

export default { cases, render, entry };
