// MOCKUP ONLY. The admin editor on the website: the REAL route tree (P3 shell + editor gate), the real site header and
// footer around it (SiteFrame), and the new AdminFrame (ADMIN bar + dates panel) around R4Shell. One case per scene.
import type { ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { R4EditorGate } from '@/modules/organiser/p3/v2/EditorGate';
import { HistoryScreen } from '@/modules/organiser/p3/screens/HistoryScreen';
import { AdminFrame } from './AdminFrame';
import { SCENES, entryOf as entryFor, sceneOf } from './data';
import './answers';

function Where() {
  return <p style={{ padding: 24, color: '#fff' }}>WENT TO {useLocation().pathname}</p>;
}

export const cases: { id: string; label: string }[] = SCENES.map((s) => ({ id: s.id, label: s.label }));

export function entry(caseId: string): string {
  return entryFor(caseId);
}

export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  // The editor reopens the sheet from choices kept over a sign-in trip: the drawing uses that to open it.
  if (scene.when) sessionStorage.setItem(`whenIsIt:${scene.seriesId}`, JSON.stringify({ choices: scene.when, signIn: false }));
  return (
    <SiteFrame>
      <Routes>
        <Route path="/account/p3" element={<AdminFrame caseId={caseId}><R4Shell /></AdminFrame>}>
          <Route path="events/:seriesId" element={<R4EditorGate fallback={<p style={{ padding: 24 }}>This event has its own older screen; not in this drawing.</p>} />} />
          <Route path="events/:seriesId/history" element={<HistoryScreen />} />
        </Route>
        <Route path="*" element={<Where />} />
      </Routes>
    </SiteFrame>
  );
}

export default { cases, render, entry };
