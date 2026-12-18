// Going faces C e2e harness: mounts the REAL event-page "Who's going" box (RsvpBlock -> faces tile ->
// GoingSheet) inside the dev server's module graph, so tests/e2e/going-faces-geometry.spec.ts measures
// shipped code at phone sizes without SSR (/event is SSR; with the placeholder key it 500s by design).
// Loaded by the spec with a dynamic import() from a page the dev app served. Not a spec; never imported by the app.
import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, ProfileGateContext } from '@/hooks/useAuth';
import { profileGateValue } from '@/lib/profileCompletion';
import { RsvpBlock } from '@/modules/event-page/bento/blocks/RsvpBlock';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';

const OCC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PUBLIC_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const EVENT_PATH = `/event/${PUBLIC_ID}?occurrenceId=${OCC}`;

const occurrence = {
  occurrenceId: OCC, startsAt: '2099-10-29 21:00:00', endsAt: null, timezone: 'Europe/London', isCancelled: false, isPast: false,
} as unknown as EventPageSnapshotOccurrence;

/** Where the gate's sign-up lands: the path and query, for the spec to read. */
const AuthLanding = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="harness-auth">{`${pathname}${search}`}</p>;
};

export function mount(signedIn: boolean): void {
  document.getElementById('root')?.setAttribute('hidden', '');
  const host = document.createElement('div');
  host.style.cssText = 'background:#0b1426;color:#f4efe3;min-height:100vh;padding:0 16px';
  document.body.appendChild(host);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const box = (
    <Suspense fallback={null}>
      <RsvpBlock publicEventId={PUBLIC_ID} occurrenceId={OCC} occurrence={occurrence} seriesLifecycle="live" />
    </Suspense>
  );
  createRoot(host).render(
    <AuthProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[EVENT_PATH]}>
          <Routes>
            <Route
              path="/event/:id"
              element={signedIn
                ? <ProfileGateContext.Provider value={profileGateValue({ status: 'complete', missing: [], profileId: 'p1' })}>{box}</ProfileGateContext.Provider>
                : box}
            />
            <Route path="/auth" element={<AuthLanding />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </AuthProvider>,
  );
}
