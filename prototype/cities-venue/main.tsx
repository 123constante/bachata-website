// DRAWING ONLY (never in the live build): the real screen components with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/doors/look.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { Screen, type P } from '@/modules/organiser/doors/screens';
import { VenueFactsCard } from '@/modules/organiser/shared/VenueEditSheet';
import { VenueDuplicate, VenueFinder } from '@/modules/organiser/shared/VenueFlow';
import { venueOptionsQueryKey } from '@/modules/organiser/shared/publicVenues';
import { CASES, listed, searchAnswer, type Door } from './data';

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const asked = String(init?.body ?? '');
  const body = url.includes('/functions/v1/venue-lookup') ? (asked.includes('"search"') ? searchAnswer : { ok: true, details: {} }) : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};
// Each case starts clean: no draft from the case before.
sessionStorage.removeItem('venue-add-draft');

const name = new URLSearchParams(location.search).get('case');
const current = name ? CASES[name] : undefined;
const go = (to: string) => () => { location.search = to ? `?case=${to}` : ''; };
/** A control the drawing does not change. */
const asToday = go('as-today');

function DoorCase({ c }: { c: Door }) {
  const qc = useQueryClient();
  qc.setQueryDefaults(venueOptionsQueryKey, { staleTime: Infinity });
  qc.setQueryData(venueOptionsQueryKey, listed);
  const [a, setA] = useState<P['a']>({ email: '', name: '', townText: '', town: null, photoUrl: '', event: '', date: '', starts: '', ends: '', venueText: '', venue: null, flyerUrl: '', pay: [], link: '', price: '', who: '', ...c.a });
  const [q, setQ] = useState(c.venue?.q ?? '');
  const [code, setCode] = useState(c.currency);
  const [open, setOpen] = useState(!!c.currencyOpen);
  const picked = go('door-pay-euro');
  const p: P = {
    dir: 'fwd', a, set: (patch) => setA((s) => ({ ...s, ...patch })), busy: false, today: '2027-01-08', rows: [],
    back: go(''), next: c.step === 'name' ? go('door-venues') : c.step === 'venue' ? picked : c.step === 'pay' ? go('door-pay-no-town') : asToday,
    whatsapp: asToday, signIn: asToday,
    match: { page: c.match ?? null, notMe: asToday, helps: false, home: asToday, country: c.country },
    code: { autoSend: false, sent: false, onAutoSent: asToday, onSend: asToday, onProven: asToday },
    towns: c.towns ?? [], pickTown: go('door-venues'), pickPicture: asToday,
    worldwide: true, townUnlisted: c.townUnlisted,
    currency: code ? { code, open, toggle: () => setOpen((o) => !o), pick: (next) => { setCode(next); setOpen(false); } } : undefined,
    askTown: c.refused ? go('door-no-town') : undefined,
    venue: {
      list: [], noMatch: false, adding: false, nearby: async () => [], ...c.venue, q, setQ,
      setAdding: (on) => go(on ? 'door-search' : 'door-venues')(), pick: picked,
    },
    near: [], useNear: asToday, addMine: asToday, changeName: asToday,
    live: { shareWord: 'Share', share: asToday, seePage: asToday, home: asToday },
    later: { title: '', rows: [], open: asToday, home: asToday },
  };
  return <div className="org-door cv-door"><Screen id={c.step} p={p} /></div>;
}

function SignedCase({ c }: { c: Extract<NonNullable<typeof current>, { path: 'signed' }> }) {
  const [text, setText] = useState(c.kind === 'find' ? c.finder.text : '');
  const [facts, setFacts] = useState(c.kind === 'card' ? c.card.facts : null);
  if (c.kind === 'find') return <VenueFinder {...c.finder} text={text} onText={setText} onGo={asToday} onRow={go('signed-isit')} onNone={go('signed-typed')} onType={go('signed-typed')} onWider={asToday} onClose={go('')} />;
  if (c.kind === 'duplicate') return <VenueDuplicate matches={c.matches} where={c.where} onUse={asToday} onDifferent={asToday} onClose={go('signed-isit')} />;
  return <VenueFactsCard {...c.card} facts={facts!} onEdit={(k, value) => setFacts((f) => ({ ...f!, [k]: { value } }))} pin={c.card.mode === 'typed' ? null : { lat: 40.412, lng: -3.703 }}
    onPin={() => {}} onSave={go('signed-duplicate')} onRetry={asToday} onRestart={go('signed-find')} onClose={go('')} />;
}

function Page() {
  if (name === 'as-today') return <main style={{ padding: '120px 16px 40px' }}><p>As today: the drawing does not change what this tap does.</p><p><a href="?" style={{ display: 'block', padding: '12px 0', textDecoration: 'underline' }}>All cases</a></p></main>;
  if (!current) {
    return (
      <main style={{ padding: '96px 16px 24px' }}>
        <h1>Venues in any country: drawing</h1>
        {([['door', 'Front door'], ['signed', 'Signed in']] as const).map(([path, title]) => (
          <section key={path}>
            <h2 style={{ marginTop: 16, fontWeight: 700 }}>{title}</h2>
            <ol>{Object.entries(CASES).filter(([, c]) => c.path === path).map(([k, c]) => <li key={k}><a href={`?case=${k}`} style={{ display: 'block', padding: '12px 0', textDecoration: 'underline' }}>{c.label}</a></li>)}</ol>
          </section>
        ))}
      </main>
    );
  }
  // The live front door covers the screen; here it sits under the site header, with the footer below.
  return current.path === 'door' ? <DoorCase c={current} /> : <div className="p3-theme" data-theme="light" style={{ minHeight: '100dvh' }}><SignedCase c={current} /></div>;
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter>
      <CityProvider>
        <SearchProvider>
          <style>{'.cv-door .p3-ob { position: relative; z-index: auto; height: calc(100dvh - 106px); }'}</style>
          <AppChrome><Page /></AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
