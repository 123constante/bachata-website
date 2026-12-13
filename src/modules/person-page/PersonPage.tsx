import PersonHub from './hub/PersonHub';
import type { PersonSnapshot } from './reads';

type Props = {
  person: PersonSnapshot;
};

/** The person hub (face, facts, one card per role page). */
export default function PersonPage({ person }: Props) {
  return <PersonHub person={person} />;
}
