// Prototype only. Made-up data; nothing is sent anywhere.
import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/organiser/theme.css';
import { RoleAreaFrame } from '@/modules/areas/shared/RoleAreaFrame';
import { WORDS, type Gig, type Role } from '@/modules/areas/shared/look/words';
import { TeacherHome, type Missing } from './screens/TeacherHome';
import { EditDetails } from './screens/EditDetails';
import { RowEditor } from './screens/RowEditor';
import { YourPhoto, type PhotoProblem } from './screens/YourPhoto';
import { CityPicker } from '@/components/ui/city-picker';
import { Join, JOIN_CASES } from './join';
import { CityPicker } from '@/components/ui/city-picker';
import { Join, JOIN_CASES } from './join';
import face from './face.jpg';

const GIGS: Gig[] = [
  { id: '1', event: 'Example Social', dow: 'Fri', day: '8', month: 'Jan', more: 0, hasPage: true },
  { id: '2', event: 'Example Class with a very long name that has to fit', dow: 'Wed', day: '13', month: 'Jan', more: 2, hasPage: true },
] as Gig[];
const noop = () => {};

const CASES: [string, string][] = [
  ['classes', 'Home: with classes'], ['photo', 'Home: new, no photo'], ['city', 'Home: no city'], ['styles', 'Home: no styles'],
  ['none', 'Home: no classes yet'], ['nopage', 'Home: classes with no page'], ['finish', 'Home: details never saved'],
  ['nolineups', 'Home: line-ups did not load'], ['nodetails', 'Home: details did not load'], ['loading', 'Home: loading'], ['notadded', 'Home: no area yet'],
  ['details', 'Edit details'], ['r-photo', 'Photo'], ['r-photo:badphoto', 'Photo: not a face'], ['r-photo:manyfaces', 'Photo: two people'], ['r-photo:uploadfail', 'Photo: upload failed'], ['r-city', 'City'],
  ...JOIN_CASES, ['r-city', 'City'],
  ...JOIN_CASES,
];

const ROWS: Record<string, { title: string; value: string; help: string; long?: boolean }> = {
  'r-city': { title: 'City', value: 'London', help: 'Town not in the list? Pick the nearest city for now.' },
  'r-whatsapp': { title: 'WhatsApp', value: '', help: 'Students see this on your page.' },
  'r-styles': { title: 'Dance styles', value: '', help: 'Tick everything you teach.' },
  'r-years': { title: 'Years teaching', value: '6', help: '' },
  'r-bio': { title: 'Short bio', value: '', help: 'Up to 280 characters. New lines are fine.', long: true },
  'r-dance': { title: 'Leader or follower', value: 'Follower', help: '' },
  'r-insta': { title: 'Instagram', value: '', help: 'Just your name, like yourname.' },
  'r-site': { title: 'Website', value: '', help: 'Starts with https://' },
};

const Screen = ({ at, role, go }: { at: string; role: Role; go: (k: string) => void }) => {
  const [typed, setTyped] = useState<string | null>(null);
  const [couple, setCouple] = useState(false);
  const dj = role === 'dj';
  const w = WORDS[role];

  if (at.startsWith('r-photo')) {
    const [, problem] = at.split(':') as [string, PhotoProblem | undefined];
    const picked = typed !== null;
    return (
      <YourPhoto name="Maria" photo={picked ? face : undefined} uploading={false} problem={problem ?? null} couple={couple}
        onCouple={() => setCouple((c) => !c)} onChoose={() => (problem ? go('r-photo') : setTyped('new'))} onMessage={noop}
        saveLabel={picked ? 'Save' : 'Nothing changed yet'} saveDisabled={!picked} saveError={null} onSave={() => go('classes')} onBack={() => go('details')} />
    );
  }
  if (ROWS[at]) {
    const r = ROWS[at];
    const v = typed ?? r.value;
    const changed = v !== r.value;
    return (
      <RowEditor title={at === 'r-styles' && dj ? 'Music you play' : r.title} help={r.help} saveLabel={changed ? 'Save' : 'Nothing changed yet'} saveDisabled={!changed} saveError={null} onSave={() => go('details')} onBack={() => go('details')}>
        {at === 'r-city'
          ? <CityPicker anyCity value={typed ?? undefined} onChange={(id) => setTyped(id)} aria-label="Your city" placeholder="Start typing your city" className="th-input" />
          : r.long
          ? <textarea className="th-input" aria-label={r.title} style={{ minHeight: 130, width: '100%', padding: 14 }} maxLength={280} value={v} onChange={(e) => setTyped(e.target.value)} />
          : <input className="th-input" aria-label={r.title} style={{ minHeight: 52, width: '100%', padding: '0 14px' }} value={v} onChange={(e) => setTyped(e.target.value)} />}
      </RowEditor>
    );
  }
  if (at === 'details') {
    const row = (key: string, label: string, value: string, need?: boolean) => ({ key, label, value, need, onClick: () => go(key === 'city' ? 'r-city' : `r-${key}`) });
    return (
      <EditDetails state="ready" pageLive saved={false} measure={{ filled: 5, total: 11, line: '5 of 11 details added' }} email="maria@example.com"
        groups={[
          [row('photo', 'Photo', 'Added'), row('city', 'City', 'London')],
          [row('whatsapp', 'WhatsApp', 'Not added'), row('styles', dj ? 'Music you play' : 'Dance styles', 'Bachata, Salsa'), row('years', 'Years teaching', '6'), row('bio', 'Short bio', 'Not added'), row('dance', 'Leader or follower', 'Follower')],
          [row('insta', 'Instagram', 'Not added'), row('site', 'Website', 'Not added')],
        ]}
        onBack={() => go('classes')} onRetry={noop} onSignIn={noop} onFinishDancer={noop} />
    );
  }
  const missing: Missing | null = at === 'photo' ? 'photo' : at === 'city' ? 'city' : at === 'styles' ? (dj ? 'music' : 'styles') : null;
  const hidden = at === 'photo' || at === 'city' || at === 'finish';
  const empty = at === 'none' || at === 'photo' || at === 'city';
  return (
    <TeacherHome role={role} state={at === 'loading' ? 'loading' : at === 'notadded' ? 'notAdded' : 'ready'} name="Maria" photo={at === 'photo' ? undefined : face}
      pageLive={at === 'nodetails' ? null : !hidden} hiddenWhy={at === 'photo' ? 'both' : at === 'finish' ? 'role' : 'photo'}
      measure={{ filled: at === 'photo' ? 0 : 5, total: 11, line: at === 'photo' ? `0 of 11 details added` : `5 of 11 details added`, next: null }}
      gigs={empty ? [] : at === 'nopage' ? GIGS.map((g) => ({ ...g, hasPage: false })) : GIGS} gigsState={at === 'nolineups' ? 'error' : 'ready'} dates={empty ? 0 : 4} showAll={false}
      main={at === 'finish' ? 'finish' : 'tell'} missing={missing} onMissing={(m) => go(m === 'photo' ? 'r-photo' : m === 'city' ? 'r-city' : 'r-styles')}
      onMain={noop} onTell={noop} onEdit={() => go('details')} onSeePage={noop} onShareGig={noop} onOpenGig={noop} onShowAll={noop} onRetry={() => go('classes')}
      onSignIn={noop} onFinishDancer={noop} onAdd={noop} onClasses={noop} onSwitch={noop} key={w.tell} />
  );
};

const App = () => {
  const [at, go] = useState('classes');
  const [role, setRole] = useState<Role>('teacher');
  return (
    <>
      <div style={{ display: 'flex', gap: 6, padding: 6 }} data-demo="">
        <select aria-label="Screen" style={{ flex: 1, minWidth: 0, minHeight: 44, fontSize: 16, background: '#fff', color: '#111', colorScheme: 'light' }} value={CASES.some(([k]) => k === at) ? at : ''} onChange={(e) => go(e.target.value)}>
          <option value="" disabled>A screen you tapped into</option>
          {CASES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" style={{ minHeight: 44, fontSize: 16, padding: '0 10px', background: '#fff', color: '#111' }} onClick={() => setRole(role === 'dj' ? 'teacher' : 'dj')}>{role === 'dj' ? 'DJ' : 'Teacher'}</button>
        <button type="button" id="next" style={{ minHeight: 44, fontSize: 16, padding: '0 10px', background: '#fff', color: '#111' }} onClick={() => go(CASES[(CASES.findIndex(([k]) => k === at) + 1) % CASES.length][0])}>Next &rsaquo;</button>
      </div>
      <QueryClientProvider client={new QueryClient()}>
        {JOIN_CASES.some(([k]) => k === at)
          ? <div className="teach-way"><Join key={at} at={at} go={go} /></div>
          : <RoleAreaFrame role={role}><Screen key={`${at}-${role}`} at={at} role={role} go={go} /></RoleAreaFrame>}
      </QueryClientProvider>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<MemoryRouter initialEntries={['/account/t']}><App /></MemoryRouter>);
