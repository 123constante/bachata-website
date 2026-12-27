// MOCKUP ONLY. Public event page (grid row 5) and Home / My events prompt (grid row 6), inside the real site header and footer.
// Public no-date and old-link states are drawn with StateCards.tsx (the live page has no such state yet).
import type { ReactNode } from 'react';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { SiteFrame } from '../../shared/Frame';
import { EVENT_NAME, LAST_NIGHT_NONE, LAST_NIGHT_PAST, setPublicCase, type PublicCase } from './data';
import { HappenedCard, NoDateCard } from './StateCards';
import { HOME_CASES, renderHome, type HomeCase } from './HomePrompt';

export const cases: { id: string; label: string }[] = [
  { id: 'pub-many', label: 'Public page: many coming dates' },
  { id: 'pub-one', label: 'Public page: one coming date' },
  { id: 'pub-none', label: 'Public page: no coming date (No date announced yet)' },
  { id: 'pub-cancelled', label: 'Public page: cancelled night in the list' },
  { id: 'pub-past', label: 'Public page: old link to a night that happened' },
  ...HOME_CASES,
];

const PUBLIC_STATES: Partial<Record<PublicCase, ReactNode>> = {
  'pub-none': <NoDateCard name={EVENT_NAME} lastNight={LAST_NIGHT_NONE} />,
  'pub-past': <HappenedCard name={EVENT_NAME} date={LAST_NIGHT_PAST} />,
};

export function render(caseId: string): ReactNode {
  if (caseId.startsWith('home-')) return renderHome(caseId as HomeCase);
  setPublicCase(caseId as PublicCase);
  return (
    <SiteFrame>
      {PUBLIC_STATES[caseId as PublicCase] ?? <BentoPage eventId={`mockup-${caseId}`} />}
    </SiteFrame>
  );
}

export default { cases, render };
