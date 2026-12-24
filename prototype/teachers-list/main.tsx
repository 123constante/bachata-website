// MOCKUP ONLY (never in the live build): the real Teachers screen with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import ListingRequestForm from '@/components/ListingRequestForm';
import { listingFormCopy } from '@/components/listingRequestCopy';
import { CityProvider } from '@/contexts/CityContext';
import { TeachersScreen, type TeachersScreenProps } from '@/modules/teachers-directory/TeachersScreen';
import { CARDS, CITIES, OTHERS, STYLE_ORDER, TEACHERS } from './data';

const CASES = { ok: 'Normal', loading: 'Loading', failed: 'Could not load', notlive: 'City not listed', empty: 'Empty city', othererr: 'Other cities failed' } as const;
type Case = keyof typeof CASES;

/** Every tap that would leave the page lands here and says where it goes. */
function Elsewhere({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (pathname === '/') return <>{children}</>;
  return (
    <div style={{ padding: '40px 16px', textAlign: 'center' }}>
      <p>This tap opens {pathname} on the live site.</p>
      <button type="button" onClick={() => navigate('/')} style={{ marginTop: 16, minHeight: 44, padding: '0 16px', borderRadius: 999, background: '#FFA600', color: '#111', fontWeight: 800 }}>Back to teachers</button>
    </div>
  );
}

function App() {
  const [kind, setKind] = useState<Case>(() => (new URLSearchParams(location.search).get('case') as Case) || 'ok');
  const [slug, setSlug] = useState('london-gb');
  const city = CITIES.find((c) => c.slug === slug)!.name;
  const london = slug === 'london-gb';
  const props: TeachersScreenProps = {
    state: kind === 'othererr' ? 'ok' : kind,
    city: kind === 'empty' ? 'Bristol' : city,
    requestedCity: kind === 'notlive' ? 'Bristol' : undefined,
    teachers: london ? TEACHERS : TEACHERS.slice(-2),
    otherTeachers: london && kind !== 'othererr' ? OTHERS : [],
    otherFailed: london && kind === 'othererr',
    cities: CITIES,
    cards: CARDS,
    styleOrder: STYLE_ORDER,
    joinHref: '/join',
    addStylesHref: '/account/teacher',
    classesHref: `/city/${slug}`,
    listingForm: <ListingRequestForm section="teachers_directory" copy={listingFormCopy('teacher', 'Bristol')} />,
    onPickCity: (s) => { setSlug(s); setKind('ok'); },
    onRetry: () => setKind('ok'),
    onRetryOther: () => setKind('ok'),
  };
  return (
    <QueryClientProvider client={new QueryClient()}>
      <CityProvider>
        <MemoryRouter>
          <div style={{ display: 'flex', overflowX: 'auto', whiteSpace: 'nowrap', gap: 6, padding: 8, background: '#fff' }}>
            {(Object.keys(CASES) as Case[]).map((k) => (
              <button key={k} type="button" aria-pressed={k === kind} onClick={() => { setSlug('london-gb'); setKind(k); }}
                style={{ flex: 'none', minHeight: 36, padding: '0 12px', borderRadius: 999, border: '1px solid #111', background: k === kind ? '#111' : '#fff', color: k === kind ? '#fff' : '#111', fontWeight: 700, fontSize: 12 }}>{CASES[k]}</button>
            ))}
          </div>
          <Elsewhere key={kind}><TeachersScreen {...props} /></Elsewhere>
        </MemoryRouter>
      </CityProvider>
    </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
