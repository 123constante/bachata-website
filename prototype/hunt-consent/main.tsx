// MOCKUP ONLY (never in the live build): the real screens and the real site chrome with made-up data. Nothing is sent to a server.
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppChrome } from '@/components/AppChrome';
import { SearchProvider } from '@/components/search/SearchProvider';
import { CityProvider } from '@/contexts/CityContext';
import { CODE_STEP_KEY } from '@/lib/codeStep';
import InviteRedeemPage from '@/modules/admin-organisers/InviteRedeemPage';
import ClaimDoor from '@/modules/organiser/doors/ClaimDoor';
import { CODE_STEP_MODE } from '@/modules/tickets/pickerModel';
import { TicketPickerB1 } from '@/modules/tickets/TicketPickerB1';
import { EMAIL, PAGE_NAME, TOKEN } from './data';

/** In journey order. */
const CASES = {
  'ticket-email': 'Buying a ticket: your email',
  'ticket-code': 'Buying a ticket: the code',
  'invite-email': 'Team invite: your email',
  'invite-code': 'Team invite: the code',
  'claim-confirm': 'Claim link: is this you?',
  'claim-confirm-no-name': 'Claim link: page name not known',
  'claim-working': 'Claim link: after the tap',
} as const;
type Case = keyof typeof CASES;

/** The taps that bring the screen up, made for the viewer: each runs once, in order, when its target appears. */
const TAPS: Partial<Record<Case, string[]>> = {
  'ticket-email': ['[aria-label="Add one Party"]', '[data-testid="picker-continue"]'],
  'ticket-code': ['[aria-label="Add one Party"]', '[data-testid="picker-continue"]'],
  'claim-working': ['[data-screen^="confirm"] .p3-ob-foot button'],
};

const kase = new URLSearchParams(location.search).get('case') as Case | null;
try {
  localStorage.clear();
  sessionStorage.clear();
  if (kase === 'ticket-code') sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: EMAIL, mode: CODE_STEP_MODE, at: Date.now(), wrong: 0 }));
} catch { /* a viewer without storage still sees the email cases */ }

function Taps({ selectors }: { selectors: string[] }) {
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      const el = document.querySelector<HTMLButtonElement>(selectors[i]);
      if (!el || el.disabled) return;
      el.click();
      i += 1;
      if (i === selectors.length) clearInterval(t);
    }, 150);
    return () => clearInterval(t);
  }, [selectors]);
  return null;
}

const path = (k: Case) => {
  if (k.startsWith('ticket')) return '/event/made-up/tickets';
  if (k.startsWith('claim')) return `/claim/${TOKEN}`;
  return k === 'invite-code' ? `/invite/${TOKEN}?step=code&email=${encodeURIComponent(EMAIL)}` : `/invite/${TOKEN}`;
};

const Screen = ({ k }: { k: Case }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path(k)]}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <Routes>
              <Route path="/event/:id/tickets" element={<TicketPickerB1 seriesId="made-up" occurrenceId={null} title="Moonlight Bachata Social" dateLine="Sat 16 Jan, 9pm" venueLine="The Example Rooms, London" onClose={() => undefined} now={new Date('2027-01-04T12:00:00Z')} />} />
              <Route path="/invite/:token" element={<InviteRedeemPage />} />
              <Route path="/claim/:token" element={<ClaimDoor token={TOKEN} pageName={k === 'claim-confirm-no-name' ? null : PAGE_NAME} />} />
            </Routes>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
    <Taps selectors={TAPS[k] ?? []} />
  </QueryClientProvider>
);

const Index = () => (
  <main style={{ padding: 16, maxWidth: 430, margin: '0 auto' }}>
    <h1 style={{ fontSize: 20, fontWeight: 800 }}>Terms line and &ldquo;Is this you?&rdquo;</h1>
    <ol style={{ marginTop: 12 }}>
      {(Object.keys(CASES) as Case[]).map((k, i) => (
        <li key={k}><a href={`?case=${k}`} style={{ display: 'flex', alignItems: 'center', minHeight: 48, borderBottom: '1px solid #444', fontSize: 15 }}>{i + 1}. {CASES[k]}</a></li>
      ))}
    </ol>
  </main>
);

createRoot(document.getElementById('root')!).render(kase && kase in CASES ? <Screen k={kase} /> : <Index />);
