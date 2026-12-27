// MOCKUP ONLY. Public event page (grid row 5) inside the real site header and footer.
// Home / My events prompt (grid row 6) is NOT drawn in this pass; see the report.
import type { ReactNode } from 'react';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { SiteFrame } from '../../shared/Frame';
import { setPublicCase, type PublicCase } from './data';

export const cases: { id: string; label: string }[] = [
  { id: 'pub-many', label: 'Public page: many coming dates' },
  { id: 'pub-one', label: 'Public page: one coming date' },
  { id: 'pub-none', label: 'Public page: no coming date (No date announced yet)' },
  { id: 'pub-cancelled', label: 'Public page: cancelled night in the list' },
  { id: 'pub-past', label: 'Public page: old link to a night that happened' },
];

export function render(caseId: string): ReactNode {
  setPublicCase(caseId as PublicCase);
  return (
    <SiteFrame>
      <BentoPage eventId={`mockup-${caseId}`} />
    </SiteFrame>
  );
}

export default { cases, render };
