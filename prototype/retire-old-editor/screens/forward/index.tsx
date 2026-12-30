// MOCKUP ONLY. E: "Which dates?" after changing the price, time or venue on one date, with made-up data.
import { useState } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { WhichDatesSheet } from './views/WhichDatesSheet';

type What = 'price' | 'time' | 'venue';
const CHANGE: Record<What, { from: string; to: string }> = {
  price: { from: '\u00a310', to: '\u00a312' },
  time: { from: '8pm to 11pm', to: '8.30pm to 11.30pm' },
  venue: { from: 'Bar Salsa', to: 'The Dance Loft' },
};
const DAY = 'Tue 12 Jan';

const cases = [
  { id: 'from-price', label: 'Price, only this date' },
  { id: 'from-price-on', label: 'Price, from this date on' },
  { id: 'from-time', label: 'Time, one later date differs' },
  { id: 'from-venue', label: 'Venue, two later dates differ' },
  { id: 'from-saving', label: 'Saving' },
  { id: 'from-error', label: 'Save failed' },
];

function Forward({ id }: { id: string }) {
  const what: What = id === 'from-time' ? 'time' : id === 'from-venue' ? 'venue' : 'price';
  const [onwards, setOnwards] = useState(id !== 'from-price');
  const keeps = id === 'from-time' ? ['Tue 9 Feb'] : id === 'from-venue' ? ['Tue 26 Jan', 'Tue 9 Feb'] : [];
  return (
    <SiteFrame>
      <WhichDatesSheet what={what} day={DAY} {...CHANGE[what]} onwards={onwards} keeps={keeps} booked={id === 'from-price' ? 0 : 7}
        busy={id === 'from-saving'} problem={id === 'from-error' ? 'Not saved. Your change is still here. Check your signal and try again.' : null}
        onPick={setOnwards} onSave={() => {}} onClose={() => {}} />
    </SiteFrame>
  );
}

export default { cases, render: (id: string) => <Forward key={id} id={id} />, entry: () => '/' };
