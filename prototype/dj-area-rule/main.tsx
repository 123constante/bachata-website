// Prototype only. Made-up data; nothing is sent anywhere. The screens are the app's own files.
import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/organiser/theme.css';
import '@/modules/areas/shared/look/teacherArea.css';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { TeacherAreaWithCheck } from '@/modules/areas/teacherProfileCheck/TeacherProfileCheck';
import { TeacherDetails } from '@/modules/areas/shared/screens/TeacherDetails';
import { SECTIONS, measure, type Draft } from '@/modules/areas/shared/look/words';
import type { ProfileField } from '@/lib/profileCompletion';
import { setMissing } from './mockCompletion';
import face from './face.jpg';

const CASES: [string, string, ProfileField[]][] = [
  ['both', 'New: no photo, no city', ['avatar_url', 'based_city_id']],
  ['photo', 'No photo', ['avatar_url']],
  ['city', 'No city', ['based_city_id']],
  ['done', 'Details screen', []],
];
const DRAFT: Draft = { photo: face, city: 'London', dj_name: 'DJ Sam', genres: ['Bachata'] };
const noop = () => {};

const Details = () => {
  const sections = SECTIONS.dj.withPicker;
  const [draft, setDraft] = useState<Draft>(DRAFT);
  return (
    <div className="th" data-look="pale" data-role="dj">
      <TeacherDetails role="dj" state="ready" back="DJ" name="Sam Rivera" photo={face} sections={sections} draft={draft} measure={{ ...measure(sections, draft), pageLive: true }}
        dirty={false} saving={false} saveError={null} errors={{}} shake={false} fromDancer={false} lessons={null} uploading={false}
        onChange={(k, v) => setDraft((d) => ({ ...d, [k]: v }))} onSave={noop} onBack={noop} onPhoto={noop} onLessons={noop} onRetry={noop} onSignIn={noop} onFinishDancer={noop} />
    </div>
  );
};

const App = () => {
  const [at, setAt] = useState(0);
  const [kase, , missing] = CASES[at];
  setMissing(missing);
  return (
    <>
      <select aria-label="Screen" style={{ width: '100%', minHeight: 44, fontSize: 16 }} value={at} onChange={(e) => setAt(Number(e.target.value))}>
        {CASES.map(([k, l], i) => <option key={k} value={i}>{l}</option>)}
      </select>
      <QueryClientProvider client={new QueryClient()} key={kase}>
        <TeacherAreaWithCheck role="dj"><Details /></TeacherAreaWithCheck>
      </QueryClientProvider>
      {kase === 'done' ? <GlobalFooter /> : null}
    </>
  );
};

createRoot(document.getElementById('root')!).render(<MemoryRouter initialEntries={['/account/dj']}><App /></MemoryRouter>);
