// Dancers page, for a signed-in dancer whose profile is not finished: why they are not listed, and the one way to fix it.
// It only shows things; the page hands it the profile's missing fields.
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import './notListedCard.css';

export type ListedField = 'first_name' | 'based_city_id' | 'dance_role' | 'avatar_url';

const FIELDS: readonly ListedField[] = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'];
const LABEL: Record<ListedField, string> = { first_name: 'First name', based_city_id: 'City', dance_role: 'Lead or follow', avatar_url: 'Photo' };

export interface NotListedCardProps {
  missing: readonly ListedField[];
  /** A first name is stored but has under 3 letters. */
  nameTooShort: boolean;
  /** Finish your profile, coming back here after. */
  href: string;
}

export function NotListedCard({ missing, nameTooShort, href }: NotListedCardProps) {
  const left = missing.length;
  const onlyName = left === 1 && missing[0] === 'first_name' && nameTooShort;
  return (
    <section className="nl-card" aria-labelledby="nl-title" data-testid="not-listed-card">
      <div className="nl-head">
        <h2 id="nl-title" className="nl-title">You are not on this page yet</h2>
        <span className="nl-count" aria-hidden="true">{FIELDS.length - left}/{FIELDS.length}</span>
      </div>
      <p className="nl-line">
        {onlyName ? 'Your first name is too short. Add the rest of it and dancers can find you here.' : `${left === 1 ? 'One thing' : `${left} things`} left, then dancers can find you here.`}
      </p>
      <ul className="nl-list">
        {FIELDS.map((f) => {
          const todo = missing.includes(f);
          return (
            <li key={f} data-todo={todo ? 'true' : 'false'}>
              <span className="nl-mark" aria-hidden="true">{!todo && <Check strokeWidth={3} />}</span>
              <span>{f === 'first_name' && todo && nameTooShort ? 'Full first name' : LABEL[f]}</span>
              <span className="sr-only">{todo ? ', to do' : ', done'}</span>
            </li>
          );
        })}
      </ul>
      <Link className="cm-btn cm-btn-or" to={href} data-testid="not-listed-finish">{onlyName ? 'Fix my name' : 'Finish my profile'}</Link>
    </section>
  );
}

/** The same place once the profile is finished: one quiet line, no button asking for a profile they already have. */
export function ListedLine({ firstName, fresh, href }: { firstName: string; fresh: boolean; href: string }) {
  return (
    <p className="nl-listed" role="status" data-testid="listed-line">
      <span className="nl-mark" data-done="true" aria-hidden="true"><Check strokeWidth={3} /></span>
      <span className="nl-listed-text">{fresh ? `Saved. You are on this page now, ${firstName}.` : `You are on this page, ${firstName}.`}</span>
      <Link className="nl-listed-link" to={href}>My profile</Link>
    </p>
  );
}
