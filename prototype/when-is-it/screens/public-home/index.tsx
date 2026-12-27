// MOCKUP ONLY. Public event page (grid row 5) inside the real site header and footer.
// Every public case mounts the real BentoPage; only its data (the event_view_p5 snapshot) is made up.
// Home / My events prompt (grid row 6) comes from home/index.tsx, merged below.
import type { ReactNode } from 'react';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { SiteFrame } from '../../shared/Frame';
import { setPublicCase, type PublicCase } from './data';
import home from './home/index';

export const cases: { id: string; label: string }[] = [
  { id: 'pub-many', label: 'Public page: many coming dates' },
  { id: 'pub-one', label: 'Public page: one coming date' },
  { id: 'pub-none', label: 'Public page: no coming date (date shows TBA)' },
  { id: 'pub-cancelled', label: 'Public page: cancelled night in the list' },
  { id: 'pub-past', label: 'Public page: old link to a night that happened' },
  ...home.cases,
];

export function render(caseId: string): ReactNode {
  if (/^(home|events)-/.test(caseId)) return home.render(caseId);
  setPublicCase(caseId as PublicCase);
  return (
    <SiteFrame>
      <BentoPage eventId={`mockup-${caseId}`} />
    </SiteFrame>
  );
}

export default { cases, render };
