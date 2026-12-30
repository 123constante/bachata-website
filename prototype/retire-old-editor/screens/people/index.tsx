// MOCKUP ONLY. B: the admin adds a teacher or DJ who is not on the site, by name, from the name search. Made-up data.
import { useEffect } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { onRpc } from '../../shared/rpc';
import { PeoplePickerScreen, type AddState } from './views/PeoplePickerScreen';

onRpc('organiser_search_people_v1', (args) => {
  const a = args as Record<string, unknown> | undefined;
  return JSON.stringify(a ?? {}).includes('Carlos') ? [{ id: '00000000-0000-4000-8000-0000000000c1', display_name: 'Carlos Ruiz', name: 'Carlos Ruiz', avatar_url: null, sublabel: 'Teacher, London' }] : [];
});

const cases = [
  { id: 'person-none', label: 'Name not found, admin' },
  { id: 'person-dj', label: 'DJ not found' },
  { id: 'person-same', label: 'Same name exists' },
  { id: 'person-saving', label: 'Adding' },
  { id: 'person-failed', label: 'Could not add' },
  { id: 'person-offline', label: 'No signal' },
  { id: 'person-organiser', label: 'Organiser, as today' },
];

function Picker({ id }: { id: string }) {
  // "Same name exists": the first tap has happened.
  useEffect(() => {
    if (id !== 'person-same') return;
    const t = setTimeout(() => document.querySelector<HTMLButtonElement>('[data-testid="picker-add-row"]')?.click(), 700);
    return () => clearTimeout(t);
  }, [id]);
  const addState = (['saving', 'failed', 'offline'].find((s) => id === `person-${s}`) ?? 'idle') as AddState;
  return (
    <SiteFrame>
      <PeoplePickerScreen role={id === 'person-dj' ? 'djing' : 'teaching'} look="match" onIds={new Set()} onPick={() => {}} onBack={() => {}} onInvite={() => {}}
        onAdd={id === 'person-organiser' ? undefined : () => {}} addState={addState}
        initialTerm={id === 'person-same' ? 'Carlos Ruiz' : id === 'person-dj' ? 'DJ Marlon' : 'Ana Lopez'} />
    </SiteFrame>
  );
}

export default { cases, render: (id: string) => <Picker key={id} id={id} />, entry: () => '/' };
