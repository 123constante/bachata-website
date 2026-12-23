// MOCKUP ONLY (never in the live build): the real teacher screens with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import { AreaFrame } from '@/modules/areas/shared/AreaFrame';
import { RoleProfileForm } from '@/modules/areas/shared/RoleProfilePage';
import { makeRoleWizardSteps } from '@/modules/areas/shared/roleWizard';
import { stylesFromDancer } from '@/modules/areas/shared/teachingStyles';
import { Fake } from './fake';

const DANCER = stylesFromDancer(['Bachata Sensual', 'Bachata Moderna', 'Salsa On1']);
const EMPTY = { years_teaching: null, teaching_styles: [] as string[] };
const CASES = {
  ticked: { label: 'New teacher', fav: DANCER, held: EMPTY, wizard: false },
  setup: { label: 'Setup question', fav: DANCER, held: EMPTY, wizard: true },
  none: { label: 'No dancer styles', fav: [] as string[], held: EMPTY, wizard: false },
  saved: { label: 'Already saved', fav: DANCER, held: { years_teaching: 6, teaching_styles: ['Dominican bachata', 'Cha cha cha'] }, wizard: false },
};
const STEP = makeRoleWizardSteps('teacher').find((s) => s.field === 'teaching_styles')!;

function Screen({ c }: { c: (typeof CASES)[keyof typeof CASES] }) {
  const [details, setDetails] = useState<Record<string, unknown>>(c.held);
  const [n, setN] = useState(0);
  return (
    <Fake.Provider value={c.fav}>
      <AreaFrame title={c.wizard ? STEP.title : 'Teacher details'} back={{ to: '/', label: 'Teacher' }} testId="mock">
        {c.wizard ? (
          <STEP.Component key={n} field="teaching_styles" value={details.teaching_styles} required saving={false} error={null}
            onAnswer={(v) => { setDetails({ ...details, teaching_styles: v }); setN(n + 1); }} />
        ) : (
          <RoleProfileForm key={n} role="teacher" details={details} saving={false} serverError={null}
            onSave={(patch) => { setDetails({ ...details, ...patch }); setN(n + 1); }} />
        )}
        {n > 0 && <p role="status" style={{ textAlign: 'center', marginTop: 8 }}>Saved (pretend)</p>}
      </AreaFrame>
    </Fake.Provider>
  );
}

function App() {
  const [key, setKey] = useState<keyof typeof CASES>(() => (new URLSearchParams(location.search).get('case') as keyof typeof CASES) || 'ticked');
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <div style={{ display: 'flex', overflowX: 'auto', whiteSpace: 'nowrap', gap: 6, padding: 8, background: '#fff' }}>
          {(Object.keys(CASES) as Array<keyof typeof CASES>).map((k) => (
            <button key={k} type="button" aria-pressed={k === key} onClick={() => setKey(k)}
              style={{ flex: 'none', minHeight: 36, padding: '0 12px', borderRadius: 999, border: '1px solid #111', background: k === key ? '#111' : '#fff', color: k === key ? '#fff' : '#111', fontWeight: 700, fontSize: 12 }}>{CASES[k].label}</button>
          ))}
        </div>
        <Screen key={key} c={CASES[key]} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
