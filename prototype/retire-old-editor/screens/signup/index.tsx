// MOCKUP ONLY. D: "Do dancers need to book first?" on Price and joining, with made-up data.
import { SiteFrame } from '../../shared/Frame';
import { CoursePricePage, type CoursePriceValues } from './views/CoursePricePage';

const DATES = ['Tue 5 Jan', 'Tue 12 Jan', 'Tue 19 Jan', 'Tue 26 Jan', 'Tue 2 Feb', 'Tue 9 Feb'];
const SAVED: CoursePriceValues = { course: '60', oneClass: '12', late: 'upto', upTo: 3 };

const cases = [
  { id: 'signup-first', label: 'Book first (now)' },
  { id: 'signup-turnup', label: 'Just turn up, chosen' },
  { id: 'signup-error', label: 'Save failed' },
];

function render(id: string) {
  return (
    <SiteFrame>
      <CoursePricePage
        value={id === 'signup-first' ? SAVED : { ...SAVED, dropIn: true }}
        saved={SAVED} classDates={DATES} nextClass={2} link={null} bookedCount={id === 'signup-first' ? 0 : 7}
        onDraft={() => {}} onLink={() => {}} onClose={() => {}}
        onSave={async () => (id === 'signup-error' ? { ok: false, error: null } : { ok: true, error: null })}
      />
    </SiteFrame>
  );
}

export default { cases, render, entry: () => '/' };
