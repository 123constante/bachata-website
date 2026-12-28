// Prototype only. Made-up data; nothing is sent anywhere.
import { hide } from './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import CommunityPage from '@/modules/community-page/CommunityPage';
import { Dancer4Flow } from '@/modules/organiser/home/onboarding/dancer4/Dancer4Flow';
import type { ProfileCompletion } from '@/lib/profileCompletion';

const NAMES: Record<string, string> = { two: 'Al', ok: 'Ana', long: 'Anastasia-Maximiliana-Konstantinopoulou-Smith' };
const CASES = {
  name: [['two', '2 letters'], ['ok', '3 letters'], ['long', 'Too long']],
  list: [['today', 'Today'], ['after', 'After']],
} as const;

/** The same wrapper the Finish your profile page draws around the questions. */
const NameStep = ({ typed }: { typed: string }) => (
  <GlobalLayout showSubheader={false} showGradientBg={false}>
    <div className="px-4 pb-24 pt-6">
      <div className="mx-auto w-full max-w-md space-y-3">
        <h1 className="text-lg font-bold text-foreground">Finish your profile</h1>
        <div className="rounded-xl border border-border bg-card p-3" onSubmitCapture={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          <Dancer4Flow
            missing={['first_name', 'based_city_id', 'dance_role', 'avatar_url']}
            profileId="p0"
            prefill={{ first_name: typed, city_id: null }}
            refetch={async () => ({}) as ProfileCompletion}
            onDone={() => {}}
          />
        </div>
      </div>
    </div>
  </GlobalLayout>
);

const App = () => {
  const [screen, setScreen] = useState<keyof typeof CASES>('name');
  const [kase, setCase] = useState<string>('two');
  hide.unfinished = kase === 'after';
  const pill = (on: boolean) => ({ minHeight: 40, padding: '0 12px', borderRadius: 20, border: '1px solid #888', background: on ? '#fff' : '#222', color: on ? '#000' : '#fff', fontSize: 13 });
  return (
    <>
      {/* A fresh cache per case, so the list is read again. */}
      <QueryClientProvider key={`${screen}-${kase}`} client={new QueryClient()}>
        <MemoryRouter initialEntries={[screen === 'list' ? '/dancers' : '/finish-profile']}>
        <AuthProvider><CityProvider><SearchProvider>
          <AppChrome>{screen === 'list' ? <CommunityPage /> : <NameStep typed={NAMES[kase] ?? ''} />}</AppChrome>
        </SearchProvider></CityProvider></AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 9999, background: '#000', borderTop: '1px solid #555', padding: 8, display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        <button type="button" style={pill(screen === 'name')} onClick={() => { setScreen('name'); setCase('two'); }}>Name step</button>
        <button type="button" style={pill(screen === 'list')} onClick={() => { setScreen('list'); setCase('today'); }}>Dancers page</button>
        <span style={{ flexBasis: '100%', height: 0 }} />
        {CASES[screen].map(([c, label]) => <button key={c} type="button" style={pill(kase === c)} onClick={() => setCase(c)}>{label}</button>)}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
