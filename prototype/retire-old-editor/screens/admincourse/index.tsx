// MOCKUP ONLY. A: the admin's step 1 also offers "A course", for the organiser picked on "Who is it for?". Made-up data.
import { useState } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { StartTile } from './views/StartTile';
import type { StartAnswers } from './views/StartParts';

const NAME = 'Salsa Nights London';
const cases = [
  { id: 'admin-start', label: 'Admin, step 1' },
  { id: 'admin-course', label: 'A course chosen' },
  { id: 'admin-left', label: 'Unfinished courses' },
  { id: 'admin-limit', label: 'Organiser at the limit' },
  { id: 'admin-saving', label: 'Opening' },
  { id: 'admin-offline', label: 'No signal' },
  { id: 'admin-signedout', label: 'Signed out' },
];

function Start({ id }: { id: string }) {
  const [value, setValue] = useState<StartAnswers>(id === 'admin-start' ? {} : { how: 'course' });
  return (
    <SiteFrame>
      <main className="p3-theme"><StartTile value={value} onChange={setValue}
        status={id === 'admin-saving' ? 'saving' : id === 'admin-offline' ? 'offline' : id === 'admin-signedout' ? 'signedout' : 'idle'}
        left={id === 'admin-left' ? [{ key: 'a', name: 'Bachata Basics', line: '6 classes, started yesterday', onOpen: () => {} }, { key: 'b', name: 'Sensual Level 2', line: '4 classes', onOpen: () => {} }] : []}
        stop={id === 'admin-limit' ? { title: `${NAME} has 25 open events.`, line: 'End or delete one first.', button: 'See their events', onTap: () => {} } : undefined}
        forPage={{ name: NAME, onChange: () => {} }} onFestival={() => {}} onFlyer={() => {}}
        onSignIn={() => {}} onNext={() => {}} onBack={() => {}} /></main>
    </SiteFrame>
  );
}

export default { cases, render: (id: string) => <Start key={id} id={id} />, entry: () => '/' };
