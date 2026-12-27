// MOCKUP ONLY. Organiser event page + "When is it?" sheet + Reason sheet. One case per made-up scene (data.ts).
// Every screen sits inside SiteFrame, so the real site header and footer surround it.
import type { ReactNode } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { SCENES, sceneOf } from './data';
import { EventPageDraw } from './EventPageDraw';

export const cases: { id: string; label: string }[] = SCENES.map((s) => ({ id: s.id, label: s.label }));

export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return <p style={{ padding: 24 }}>No such case: {caseId}</p>;
  return (
    <SiteFrame>
      <EventPageDraw key={caseId} scene={scene} />
    </SiteFrame>
  );
}

export default { cases, render };
