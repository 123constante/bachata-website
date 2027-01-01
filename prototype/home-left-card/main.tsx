// Prototype only. The real header, tabs and Home screen on made-up data.
import './net';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import HomeScreen from '@/modules/dancer-app/screens/home/HomeScreen';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { CASES, PROFILE, current } from './cases';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';

const PHOTO = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22%3E%3Crect width=%2264%22 height=%2264%22 fill=%22%23b9b0a0%22/%3E%3C/svg%3E';

const client = () => {
  const q = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } });
  q.setQueryData(myDancerEditKey('made-up'), current.c.noPhoto ? PROFILE : makeProfile({ first_name: 'Ana', dance_role: 'Follower', based_city_id: CITY_LONDON.id, avatar_url: PHOTO }));
  q.setQueryData(['my-dancer-numbers', 'made-up'], { went: current.c.past.length });
  q.setQueryData(['profile-match-candidates', 'made-up'], []);
  return q;
};

const Elsewhere = () => {
  const go = useNavigate();
  return (
    <div style={{ padding: 24 }}>
      <p>Drawing only. In the app this opens the next screen: Start opens the profile questions.</p>
      <button type="button" style={{ height: 48, width: '100%' }} onClick={() => go(-1)}>Back to Home</button>
    </div>
  );
};

const App = () => {
  const [i, setI] = useState(0);
  current.c = CASES[i];
  return (
    <>
      <div data-demo style={{ background: '#fff', color: '#000', padding: 6, borderBottom: '2px dashed #999' }}>
        <select aria-label="Which person" value={i} onChange={(e) => setI(Number(e.target.value))} style={{ width: '100%', height: 40, fontSize: 16 }}>
          {CASES.map((c, k) => <option key={c.label} value={k}>{`${k + 1}. ${c.label}`}</option>)}
        </select>
      </div>
      <QueryClientProvider client={client()} key={i}>
        <MemoryRouter initialEntries={['/app/home']}>
          <Routes>
            <Route path="/app" element={<DancerAppShell />}>
              <Route path="home" element={<HomeScreen />} />
              <Route path="*" element={<Elsewhere />} />
            </Route>
            <Route path="*" element={<Elsewhere />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
