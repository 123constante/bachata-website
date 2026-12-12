import PersonHub from './hub/PersonHub';
// Through the seam src/pages/DancerProfile.tsx, never from dancer-app (isolation rule c).
import type { PublicPageV2Data } from '@/modules/dancer-app/public-page/model';
import type { PersonSnapshot } from './reads';

type Props = {
  person: PersonSnapshot;
  /** The slug (or id) this page was opened with; role-page links reuse it. */
  slugOrId: string;
  /** From the /people loader (same read as /dancers/:id): v2 when the dancer area is open; null/absent = the classic grid. */
  publicPage?: PublicPageV2Data | null;
};

/** The person hub (face, facts, one card per role page). */
export default function PersonPage(props: Props) {
  return <PersonHub person={props.person} />;
}
