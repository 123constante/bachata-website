// MOCKUP ONLY (never in the live build): real site header, real homes with made-up data, the new loading screen.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import { SearchProvider } from '@/components/search/SearchProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GlobalHeader } from '@/components/GlobalHeader';
import { CityProvider } from '@/contexts/CityContext';
import { ProfileGateContext } from '@/hooks/useAuth';
import { profileGateValue } from '@/lib/profileCompletion';
import HomeFixture from '@/modules/organiser/p3/r4/__fixtures__/homeFixture';
import { setFakeBackend } from '@/modules/dancer-app/api/rpc';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DancerAppRoutes } from '@/modules/dancer-app/shell/DancerAppRoutes';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import { TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
import type { HomeShape } from '@/lib/profileHomeShape';

// nothing leaves the page: any read the made-up data does not cover gets an empty answer
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
setFakeBackend(createFakeBackend());
const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnWindowFocus: false } } });
const gate = profileGateValue({ status: 'complete', missing: [], profileId: null }, true);

type Who = 'organiser' | 'dancer';
type How = 'known' | 'first' | 'fail';
interface Case { who: Who; how: How; hold: boolean }
const homePath = (who: Who) => (who === 'organiser' ? '/account/p3?case=tonight' : '/app/home');

function Site() {
  return (
    <>
      <GlobalHeader />
      <div style={{ minHeight: '100dvh', background: '#0a0a0a', color: '#fff', textAlign: 'center', padding: '190px 20px 0' }}>
        <p style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>Any page of the site</p>
        <p style={{ fontSize: 15, color: '#b5aa9c', marginTop: 14 }}>Tap Profile above.</p>
      </div>
    </>
  );
}

/** What /account does: one loading screen, then the home (or Try again). */
function Deciding({ c, onRetried }: { c: Case; onRetried: () => void }) {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const shape: HomeShape = c.how === 'first' ? 'unknown' : c.who;
  useEffect(() => {
    if (c.hold || failed) return;
    const t = window.setTimeout(() => {
      if (c.how === 'fail') setFailed(true);
      else navigate(homePath(c.who), { replace: true });
    }, 1500);
    return () => window.clearTimeout(t);
  }, [c, failed, navigate]);
  return <TimedProfileLoading shape={shape} failed={failed} onRetry={() => { setFailed(false); onRetried(); }} />;
}

function Journey({ c, onRetried }: { c: Case; onRetried: () => void }) {
  const deciding = <Deciding c={c} onRetried={onRetried} />;
  const dancerShape = c.who === 'dancer' && c.how !== 'first';
  return (
    <MemoryRouter initialEntries={['/']}>
      <CityProvider>
      <SearchProvider>
      <Routes>
        <Route path="/" element={<Site />} />
        {dancerShape
          ? <Route element={<DancerAppShell />}><Route path="/account" element={deciding} /></Route>
          : <Route path="/account" element={deciding} />}
        <Route path="/account/p3/*" element={<HomeFixture />} />
        <Route path="/app/*" element={<DancerAppRoutes />} />
        <Route path="*" element={<Site />} />
      </Routes>
      </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  );
}

const Choice = ({ on, k, onClick, children }: { on: boolean; k: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" data-k={k} onClick={onClick} style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid #8a8178', background: on ? '#1d1a17' : '#fff', color: on ? '#fff' : '#1d1a17', fontSize: 14, fontWeight: 600 }}>{children}</button>
);

function App() {
  const [c, setC] = useState<Case>({ who: 'organiser', how: 'known', hold: false });
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const pick = (p: Partial<Case>) => { setC((o) => ({ ...o, ...p })); setRun((n) => n + 1); };
  return (
    <>
      <Journey key={run} c={c} onRetried={() => pick({ how: 'known' })} />
      <div id="pick" style={{ position: 'fixed', left: 8, bottom: 92, zIndex: 2000, maxWidth: 'calc(100vw - 16px)' }}>
        {open && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, marginBottom: 8, borderRadius: 14, background: '#e9e6e2', boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <Choice k="organiser" on={c.who === 'organiser'} onClick={() => pick({ who: 'organiser' })}>Organiser</Choice>
              <Choice k="dancer" on={c.who === 'dancer'} onClick={() => pick({ who: 'dancer' })}>Dancer</Choice>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <Choice k="known" on={c.how === 'known'} onClick={() => pick({ how: 'known' })}>Normal</Choice>
              <Choice k="first" on={c.how === 'first'} onClick={() => pick({ how: 'first' })}>First tap</Choice>
              <Choice k="fail" on={c.how === 'fail'} onClick={() => pick({ how: 'fail' })}>No signal</Choice>
            </div>
            <Choice k="hold" on={c.hold} onClick={() => pick({ hold: !c.hold })}>Stop on loading</Choice>
          </div>
        )}
        <Choice k="menu" on={open} onClick={() => setOpen((v) => !v)}>Mockup choices</Choice>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <ProfileGateContext.Provider value={gate}>
      <TooltipProvider><App /></TooltipProvider>
    </ProfileGateContext.Provider>
  </QueryClientProvider>,
);
