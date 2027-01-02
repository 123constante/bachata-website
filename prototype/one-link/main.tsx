// Drawing only. Made-up people and pages; nothing is saved or sent.
import './stub';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { GlobalHeader } from '@/components/GlobalHeader';
import FocusHeader from '@/components/layout/FocusHeader';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSetupScreen } from '@/lib/focusMode';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { GeolocationProvider } from '@/hooks/GeolocationProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { InvitePage, LinkDead, LinkUsed } from '@/modules/teacher-way-in/views/InviteScreens';
import { MessageUs } from '@/modules/teacher-way-in/views/JoinScreens';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { PeopleList, type Open, type Person } from '@/modules/teacher-claim/PeopleList';
import { Partly, ThisIsMe, UndoAll, Yours, type Gets } from '@/modules/teacher-claim/ClaimScreens';

const page = (id: string, name: string, why: string, ticked: boolean) => ({ id, name, why, ticked });
const PEOPLE: Person[] = [
  { id: 'sam', name: 'Sam Rivera', facts: 'Teacher \u00b7 London \u00b7 photo \u00b7 3 upcoming classes', status: null, own: 'Teacher page: Sam Rivera',
    pages: [page('ss', 'Organiser page: Sensual Sundays', 'Uses Sam\u2019s phone number', true), page('bt', 'Organiser page: Bachata Thursdays', 'On the team list only, so not ticked', false)] },
  { id: 'maya', name: 'Maya Cole', facts: 'Teacher \u00b7 Bristol \u00b7 no photo', status: 'Link sent', own: 'Teacher page: Maya Cole', pages: [] },
  { id: 'duo', name: 'Alex and Jo', facts: 'Teacher \u00b7 London', status: null, own: 'Teacher page: Alex and Jo', pages: [], pair: true },
];
const LOOSE: Person[] = [
  { id: 'bt', name: 'Bachata Thursdays', facts: 'Organiser page \u00b7 London', status: null, own: null, pages: [page('bt', 'Organiser page: Bachata Thursdays', 'No owner yet', true)] },
  { id: 'fri', name: 'Friday Social', facts: 'Organiser page \u00b7 Leeds', status: null, own: null, pages: [page('fri', 'Organiser page: Friday Social', 'No owner yet', true)] },
];
// empty = what the next question steps will fill; teacher words match person-page wall/model.ts.
const T_EMPTY = 'Styles, levels and years teaching not filled in yet.';
const O_EMPTY = 'Logo and kind of page not filled in yet.';
const ORG: Gets[] = [{ kind: 'Organiser page', name: 'Friday Social', city: 'Leeds', empty: O_EMPTY }];
const EMAIL = 'sam@example.invalid';
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#c98a5b"/><circle cx="48" cy="38" r="18" fill="#f3d3b5"/><ellipse cx="48" cy="90" rx="32" ry="28" fill="#33415c"/></svg>')}`;
const ALL: Gets[] = [{ kind: 'Teacher page', name: 'Sam Rivera', city: 'London', photo: PHOTO, empty: T_EMPTY }, { kind: 'Organiser page', name: 'Sensual Sundays', city: 'London', empty: O_EMPTY }];
const MANY: Gets[] = [...ALL, { kind: 'Organiser page', name: 'Salsa and Bachata Social Sheffield', city: 'Sheffield', empty: O_EMPTY }, { kind: 'Organiser page', name: 'Bachata Sensual Wednesdays Hammersmith', city: 'Newcastle upon Tyne' }];

const CASES = [
  ['list', '1 Your list'], ['listLoading', 'loading'], ['listError', 'no load'], ['listBad', 'bad signal'], ['listCopy', 'not copied'],
  ['me', '2 This is me'], ['meIn', 'signed in'], ['meOrg', 'organiser only'], ['meError', 'error'], ['partly', 'one page taken'], ['partlyHas', 'already has a page'], ['meThree', '3 pages'], ['meFour', '4 pages, long names'], ['after', 'after This is me'], ['afterOne', 'after, one page'], ['afterNext', 'after Finish'], ['dead', 'old link'], ['used', 'used link'],
  ['undo', '3 Undo'], ['undoDone', 'undone'], ['undoAlready', 'already'], ['undoKept', 'tickets on sale'], ['undoError', 'undo error'], ['undoDenied', 'not admin'], ['undoMissing', 'no claim'], ['mail', 'email to you'], ['mailPartly', 'email, one taken'],
] as const;
type Case = (typeof CASES)[number][0];

const wait = (fn: () => void) => window.setTimeout(fn, 600);
const Spacer = () => <div className="h-[var(--app-header-h,60px)] shrink-0" aria-hidden="true" />;
const Site = ({ children }: { children: ReactNode }) => <><GlobalHeader /><Spacer />{children}<GlobalFooter /></>;
const Setup = ({ children }: { children: ReactNode }) => { useSetupScreen(true); return <><FocusHeader /><Spacer />{children}</>; };

function List({ kase }: { kase: Case }) {
  const [state, setState] = useState<'ready' | 'loading' | 'error'>(kase === 'listLoading' ? 'loading' : kase === 'listError' ? 'error' : 'ready');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Open>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const match = (p: Person) => p.name.toLowerCase().includes(search.trim().toLowerCase());
  const mark = (p: Person) => (sent.includes(p.id) ? { ...p, status: 'Link sent' } : p);
  const bad = kase === 'listBad';
  const onOpen = (id: string | null) => {
    setToast(null);
    setOpen(id ? { id, state: 'loading' } : null);
    if (id) wait(() => setOpen((o) => (o?.id === id ? { id, state: bad && !sent.includes('tried') ? 'error' : 'ready' } : o)));
  };
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('admin.peopleWaiting')}>
      <PeopleList
        state={state} people={PEOPLE.filter(match).map(mark)} loose={LOOSE.filter(match).map(mark)} total={112} search={search} open={open} toast={toast} addable={LOOSE.flatMap((p) => p.pages)}
        onSearch={setSearch} onOpen={onOpen}
        onCopy={(p) => { setOpen(null); setSent((s) => [...s, p.id]); setToast('Copied'); window.setTimeout(() => setToast(null), 2000); }}
        onShare={(p, ids, own) => {
          setOpen({ id: p.id, state: 'sharing' });
          wait(() => {
            if (bad) { setOpen({ id: p.id, state: 'shareFailed' }); return; }
            if (kase === 'listCopy') { setOpen({ id: p.id, state: 'notCopied' }); return; }
            window.setTimeout(() => setToast(null), 2000);
            setOpen(null); setSent((s) => [...s, p.id]);
            setToast(`Link ready for ${p.name}: ${ids.length + (own ? 1 : 0)} ${ids.length + (own ? 1 : 0) === 1 ? 'page' : 'pages'}`);
          });
        }}
        onRetry={() => {
          if (!open) { setState('loading'); wait(() => setState('ready')); return; }
          setSent((s) => [...s, 'tried']); setOpen({ id: open.id, state: 'loading' }); wait(() => setOpen({ id: open.id, state: 'ready' }));
        }}
      />
    </GlobalLayout>
  );
}

function Claim({ kase, go }: { kase: Case; go: (c: Case) => void }) {
  const [busy, setBusy] = useState(false);
  const help = <MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />;
  if (kase === 'dead') return <Setup><InvitePage><LinkDead line="Ask Ricky for a new one." help={help} /></InvitePage></Setup>;
  if (kase === 'afterNext') return <Setup><InvitePage><p style={{ padding: 24, textAlign: 'center', color: '#16130f' }}>Next come the question screens you already have. They are not redrawn here.</p></InvitePage></Setup>;
  if (kase === 'after' || kase === 'afterOne') return <Setup><InvitePage><Yours gets={kase === 'afterOne' ? ORG : ALL} onNext={() => go('afterNext')} /></InvitePage></Setup>;
  if (kase === 'used') return <Setup><InvitePage><LinkUsed signIn="/auth" /></InvitePage></Setup>;
  if (kase === 'partly') return <Setup><InvitePage><Partly missed="Sensual Sundays was taken by someone else." got={[ALL[0]]} onNext={() => go('after')} /></InvitePage></Setup>;
  if (kase === 'partlyHas') return <Setup><InvitePage><Partly missed="Your account already has a teacher page, so the one in this link was not added." got={[ALL[1]]} onNext={() => go('after')} /></InvitePage></Setup>;
  return (
    <Setup><InvitePage>
      <ThisIsMe
        name={kase === 'meOrg' ? 'Friday Social' : 'Sam Rivera'} city={kase === 'meOrg' ? 'Leeds' : 'London'} page={kase === 'meOrg'} gets={kase === 'meOrg' ? ORG : kase === 'meThree' ? MANY.slice(0, 3) : kase === 'meFour' ? MANY : ALL} email={kase === 'meIn' ? EMAIL : null}
        busy={busy} error={kase === 'meError' ? 'Something went wrong. Try again.' : null}
        onMe={() => { setBusy(true); wait(() => { setBusy(false); go('after'); }); }} onSwitch={() => go('me')}
      />
    </InvitePage></Setup>
  );
}

function Undo({ kase, go }: { kase: Case; go: (c: Case) => void }) {
  const [busy, setBusy] = useState(false);
  if (kase === 'mail' || kase === 'mailPartly') return (
    <div style={{ background: '#fff', color: '#111', padding: 16, margin: 12, borderRadius: 12 }}>
      <p style={{ fontSize: 13, opacity: 0.7 }}>Email to you, sent at once</p>
      <p style={{ fontWeight: 700, margin: '6px 0' }}>Sam Rivera claimed their pages</p>
      <p>{EMAIL} now owns:<br />Teacher page: Sam Rivera<br />{kase === 'mail' ? 'Organiser page: Sensual Sundays' : 'Not handed over: Sensual Sundays, already taken'}</p>
      <button type="button" onClick={() => go('undo')} style={{ minHeight: 44, marginTop: 10, padding: '0 16px', background: '#111', color: '#fff', border: 0, borderRadius: 10, fontWeight: 700 }}>Undo</button>
    </div>
  );
  const state = kase === 'undoDenied' ? 'denied' : kase === 'undoMissing' ? 'missing' : kase === 'undoDone' ? 'done' : kase === 'undoAlready' ? 'already' : kase === 'undoKept' ? 'kept' : 'ask';
  return (
    <Site><div className="teach-way">
      <UndoAll
        state={state} email={EMAIL} gets={ALL} busy={busy} kept={['Sensual Sundays']}
        error={kase === 'undoError' ? 'That did not work. Check your connection and try again.' : null}
        onUndo={() => { setBusy(true); wait(() => { setBusy(false); go('undoDone'); }); }} onHome={() => go('list')} onSignIn={() => {}}
      />
    </div></Site>
  );
}

function App() {
  const [kase, setKase] = useState<Case>('list');
  const [menu, setMenu] = useState(false);
  const group = kase.startsWith('list') ? 'list' : kase.startsWith('undo') || kase.startsWith('mail') ? 'undo' : 'claim';
  const path = group === 'list' ? '/admin/people-waiting' : group === 'undo' ? '/teacher-claim/undo/x' : '/claim/teacher-link/x';
  return (
    <>
      <button type="button" data-demo data-screens onClick={() => setMenu((m) => !m)} style={{ position: 'fixed', right: 0, top: '62%', zIndex: 2147483001, fontSize: 12, padding: '8px 10px', borderRadius: '8px 0 0 8px', border: 0, background: '#333', color: '#fff', opacity: 0.85 }}>Screens</button>
      <div data-demo hidden={!menu} style={{ position: 'fixed', left: 8, right: 8, top: '25%', zIndex: 2147483000, display: menu ? 'flex' : 'none', flexWrap: 'wrap', gap: 6, padding: 10, borderRadius: 12, background: '#333' }}>
        {CASES.map(([k, label]) => (
          <button key={k} type="button" data-case={k} onClick={() => { setKase(k); setMenu(false); }} style={{ flexShrink: 0, fontSize: 12, padding: '8px 10px', borderRadius: 6, border: 0, background: k === kase ? '#fff' : '#555', color: k === kase ? '#000' : '#fff' }}>{label}</button>
        ))}
      </div>
      <MemoryRouter key={kase} initialEntries={[path]}><CityProvider><SearchProvider><GeolocationProvider><TooltipProvider>
        {group === 'list' ? <Site><List kase={kase} /></Site> : group === 'undo' ? <Undo kase={kase} go={setKase} /> : <Claim kase={kase} go={setKase} />}
      </TooltipProvider></GeolocationProvider></SearchProvider></CityProvider></MemoryRouter>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>);
