// DRAWING ONLY (never in the live build): the real screens with made-up data. Nothing is sent to a server.
import { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { PosterTickets } from '@/modules/dancer-app/screens/tickets/TicketCard';
import { TicketRoleCard } from '@/modules/dancer-app/screens/tickets/TicketRoleCard';
import { CARD_COPY } from '@/modules/dancer-app/screens/tickets/model';
import MyTicketsPage from '@/modules/tickets/MyTicketsPage';
import { PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { FIXED_OPTIONS, WORDS, isLoaded, loadOptions } from '@/modules/setup-profile/moreQuestionData';
import { MoreQuestions, type Choice } from './MoreQuestions';
import { QuestionBox, drawn } from './TicketQuestionBox';

/** What this drawing opens after "Yes" on the partner question. */
const PARTNER_GROUPS = [
  { key: 'kinds', label: 'What for? Pick any.', options: PARTNER_KINDS_V3.map((k) => ({ id: k.value, name: k.label })) },
  { key: 'role', label: 'Their role', options: PARTNER_ROLES_V3.map((r) => ({ id: r.value, name: r.label })) },
  { key: 'years', label: 'Years dancing', options: PARTNER_YEARS_V3.map((y) => ({ id: y.id, name: y.label })) },
];

const night = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const token = 'ab12'.repeat(16);
const ticketRow = { ticket_id: 't1', order_id: 'o1', event_title: 'Sensual Saturdays', occurrence_date: night, start_time: '20:00:00', ticket_type_name: 'Party', qr_token: token, short_code: 'K7M4Q', checked_in: false };

// Drawing only: nothing leaves the page.
window.fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input);
  const body = url.includes('my_tickets_v1') ? { tickets: [ticketRow] } : url.includes('/rpc/') ? null : [];
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
};

const BASICS = ['name', 'city', 'role', 'photo'] as const;
type Key = keyof typeof WORDS;
const EXTRAS = (['styles', 'languages', 'achievements'] as Key[]).filter((k) => k in WORDS);
const MANY: readonly Key[] = ['languages', 'styles', 'songs', 'achievements'];
const CASES = {
  paid: { label: 'After paying', basics: true, musts: ['nationality', 'start_year', 'partner'] as Key[], page: 'app' },
  basics: { label: 'Older member', basics: false, musts: ['nationality', 'start_year', 'partner'] as Key[], page: 'app' },
  one: { label: '1 left', basics: false, musts: ['partner'] as Key[], page: 'app' },
  mine: { label: 'My tickets', basics: true, musts: ['nationality', 'start_year', 'partner'] as Key[], page: 'mine' },
  optional: { label: 'Skip screens', basics: false, musts: [] as Key[], page: 'app' },
};
type Case = keyof typeof CASES;

function client(basics: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } });
  qc.setQueryData(myDancerEditKey('drawing-user'), {
    first_name: basics ? null : 'Sam', dance_role: basics ? null : 'follow', other_roles: [], buyer_roles: [],
    strength: { missing: basics ? ['first_name', 'city', 'role', 'photo'] : [], score: 0 },
  });
  return qc;
}

function Question({ k, count, must, onBack, onNext, onRest }: { k: Key; count: string; must: boolean; onBack: () => void; onNext: () => void; onRest: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [groups, setGroups] = useState<Record<string, string[]>>({});
  const [list, setList] = useState<readonly Choice[]>([]);
  useEffect(() => { if (isLoaded(k)) void loadOptions(k).then(setList); }, [k]);
  const words = WORDS[k];
  return (
    <MoreQuestions
      step={k} {...words}
      lead={must ? words.lead : `${words.lead} You can skip this.`}
      count={count}
      options={isLoaded(k) ? list : FIXED_OPTIONS[k]}
      picked={picked}
      onPick={(id) => setPicked((p) => (!MANY.includes(k) ? [id] : p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))}
      groups={k === 'partner' && picked[0] === 'yes' ? PARTNER_GROUPS : undefined}
      groupPicked={groups}
      onGroupPick={(g, id) => setGroups((p) => ({ ...p, [g]: [id] }))}
      text={text} onText={setText}
      onBack={onBack} onContinue={onNext}
      onSkip={must ? undefined : onNext}
      onSkipRest={must ? undefined : onRest}
    />
  );
}

function Flow({ name }: { name: Case }) {
  const c = CASES[name];
  const queue: Key[] = [...c.musts, ...EXTRAS];
  // -1 = the ticket page; queue.length = finished, back on the ticket.
  const [idx, setIdx] = useState(name === 'optional' ? 0 : -1);
  if (idx >= 0 && idx < queue.length) {
    const k = queue[idx];
    const must = idx < c.musts.length;
    return (
      <>
        {idx === 0 && c.basics && <p className="d-note">Name, city, lead or follow and photo come first: today&rsquo;s screens, unchanged.</p>}
        <Question key={k} k={k} must={must}
          count={must ? `${BASICS.length + idx + 1} of ${BASICS.length + c.musts.length}` : `Extra ${idx - c.musts.length + 1} of ${EXTRAS.length}`}
          onBack={() => setIdx(idx - 1)} onNext={() => setIdx(idx + 1)} onRest={() => setIdx(queue.length)} />
      </>
    );
  }
  const done = idx >= queue.length;
  const left = done ? 0 : (c.basics ? BASICS.length : 0) + c.musts.length;
  const next = c.basics ? 'What do we call you?' : c.musts.length ? WORDS[c.musts[0]].title : '';
  const start = () => setIdx(0);
  Object.assign(drawn, { left, next, onStart: start });
  if (c.page === 'mine') {
    return (
      <QueryClientProvider client={client(!done)}>
        <MemoryRouter initialEntries={['/account/my-tickets']}><CityProvider><SearchProvider><MyTicketsPage /></SearchProvider></CityProvider></MemoryRouter>
      </QueryClientProvider>
    );
  }
  const ticket = { ticketId: 't1', typeName: 'Party', qrToken: token, checkedIn: false, shortCode: 'K7M4Q', eventTitle: 'Sensual Saturdays', eventDate: night };
  const body = (
    <div className="dt-screen dt-poster" data-testid="tickets-screen" data-poster="on">
      <Suspense fallback={null}><PosterTickets view={{ kind: 'tickets', tickets: [ticket] }} retry={() => {}} copy={CARD_COPY} /></Suspense>
      <TicketRoleCard />
      {left > 0 && <QuestionBox left={left} next={next} onStart={start} />}
    </div>
  );
  return (
    <QueryClientProvider client={client(c.basics && !done)}>
      <MemoryRouter initialEntries={['/app/tickets']}>
        <CityProvider><SearchProvider>
          <Routes><Route element={<DancerAppShell />}><Route path="/app/tickets" element={body} /></Route></Routes>
        </SearchProvider></CityProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function App() {
  const [name, setName] = useState<Case>('paid');
  const [run, setRun] = useState(0);
  return (
    <>
      <style>{'.d-bar{display:flex;gap:6px;overflow-x:auto;padding:8px;background:#000;position:sticky;top:0;z-index:9999}.d-bar button{flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:8px;border:1px solid #666;color:#fff;background:#222;font-size:13px}.d-bar button[aria-pressed=true]{background:#fff;color:#000}.d-note{margin:0;padding:8px 12px;background:#ffd54a;color:#000;font-size:12px}.d-bar{height:61px;box-sizing:border-box}.spf.pq{height:calc(100dvh - 61px)!important}'}</style>
      <div className="d-bar">
        {(Object.keys(CASES) as Case[]).map((k) => <button key={k} type="button" aria-pressed={k === name} onClick={() => { setName(k); setRun(run + 1); }}>{CASES[k].label}</button>)}
      </div>
      <Flow key={`${name}-${run}`} name={name} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
