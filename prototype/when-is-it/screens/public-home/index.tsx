// MOCKUP ONLY. Public event page (grid row 5) inside the real site header and footer.
// Every public case mounts the real BentoPage; only its data (the event_view_p5 snapshot) is made up.
// Home / My events prompt (grid row 6) comes from HomePrompt.tsx, merged below.
import type { ReactNode } from 'react';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { SiteFrame } from '../../shared/Frame';
import { setPublicCase, type PublicCase } from './data';
import { HOME_CASES, renderHome, type HomeCase } from './HomePrompt';

export const cases: { id: string; label: string }[] = [
  { id: 'pub-many', label: 'Public page: many coming dates' },
  { id: 'pub-one', label: 'Public page: one coming date' },
  { id: 'pub-none', label: 'Public page: no coming date (No date announced yet)' },
  { id: 'pub-cancelled', label: 'Public page: cancelled night in the list' },
  { id: 'pub-past', label: 'Public page: old link to a night that happened' },
  ...HOME_CASES,
];

export function render(caseId: string): ReactNode {
  if (caseId.startsWith('home-')) return renderHome(caseId as HomeCase);
  setPublicCase(caseId as PublicCase);
  return (
    <SiteFrame>
      <BentoPage eventId={`mockup-${caseId}`} />
    </SiteFrame>
  );
}

export default { cases, render };
