// DRAWING ONLY (never in the live build): the delete steps with made-up data, inside the real site header
// and footer. Nothing is sent to a server. This file is the wiring; the screen file only shows what it is given.
import './stub';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { AccountShell } from '@/modules/areas/shared/AccountShell';
import { PAGE_TITLE } from '@/modules/areas/shared/typeScale';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { ACCOUNT_CONTACT_EMAIL, DELETE_UNCONFIRMED, deleteRefusalMessage } from '@/lib/accountDeletionCopy';
import { DeleteSteps, DeletedWords, SettingsDeleteCard, type DeleteStepNo, type DeleteStepsProps, type ReasonId } from '@/components/account/DeleteSteps';

const CASES = {
  s1: '1 Why', s2: '2 Before you go', s3: '3 Hide offer', s4: '4 Type DELETE', noprofile: 'No profile to hide',
  emails: 'Two emails', exportfail: 'Download fails', hidefail: 'Hiding fails', unconfirmed: 'No answer', late: 'Refused late',
  checking: 'Checking', checkfail: 'Check failed', blocked: 'Blocked', settings: 'Settings card', deleted: 'Deleted page', words: 'Other words',
} as const;
type Case = keyof typeof CASES;
const STEP_OF: Partial<Record<Case, DeleteStepNo>> = { s2: 2, s3: 3, s4: 4, emails: 2, exportfail: 2, hidefail: 3, unconfirmed: 4, late: 4 };
const PATH = '/account/settings/delete';
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

function EmailsNote() {
  return (
    <section className="space-y-[8px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]">
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">Both emails are on this account</h2>
      <p className="text-[15px] text-[var(--fg)]">s***@example.com and s***@work.example will both stop opening it.</p>
      <p className="text-[15px] text-[var(--fg)]">Sign in with either one within 30 days to undo.</p>
    </section>
  );
}

function Words() {
  const row = (where: string, was: string, now: string) => (
    <section className="space-y-[6px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]">
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">{where}</h2>
      <p className="text-[13px] text-[var(--mut)] line-through">{was}</p>
      <p className="text-[14px] text-[var(--fg)]">{now}</p>
    </section>
  );
  return (
    <div className="space-y-[12px]">
      {row('Privacy page', 'When you delete your account, it is hidden from everyone at once: your profile, name and photo are no longer shown anywhere public.',
        'When you delete your account, your account and dancer, teacher and DJ pages are hidden at once. Organiser, videographer and vendor pages stay public.')}
      {row('Privacy page, download', 'There you can download everything we hold about you, hide your profile, or delete your account.',
        'There you can download your data (email, profiles, roles, ratings and attendance), hide your profile, or delete your account.')}
      {row('Sign in after 30 days', 'It is hidden from everyone and more than 30 days have passed, so signing in no longer brings it back.',
        'It is hidden and more than 30 days have passed, so signing in no longer brings it back.')}
    </div>
  );
}

function Page({ kind }: { kind: Case }) {
  const navigate = useNavigate();
  const step = ((useLocation().state as { step?: DeleteStepNo } | null)?.step ?? 1) as DeleteStepNo;
  const offerHide = kind !== 'noprofile';
  const [reason, setReason] = useState<ReasonId | null>(null);
  const [exporting, setExporting] = useState<DeleteStepsProps['exporting']>(kind === 'exportfail' ? 'failed' : 'idle');
  const [hide, setHide] = useState<DeleteStepsProps['hide']>({ done: false, asking: false, busy: false, error: null });
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<DeleteStepsProps['check']>(kind === 'checking' ? 'loading' : kind === 'checkfail' ? 'failed' : kind === 'blocked' ? 'blocked' : 'ok');
  const [view, setView] = useState<'steps' | 'settings' | 'deleted' | 'words'>(kind === 'settings' || kind === 'deleted' || kind === 'words' ? kind : 'steps');

  // Each step is one history entry, so the phone's own Back goes one step back.
  const go = (to: DeleteStepNo) => { window.history.pushState({ step: to }, ''); navigate(PATH, { replace: true, state: { step: to } }); window.scrollTo(0, 0); };
  useEffect(() => {
    // Back and Forward both land on the step that history entry holds.
    const moved = (e: PopStateEvent) => { navigate(PATH, { replace: true, state: { step: e.state?.step ?? 1 } }); window.scrollTo(0, 0); };
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, [navigate]);

  const onContinue = () => go(step === 2 && !offerHide ? 4 : ((step + 1) as DeleteStepNo));
  const onDelete = async () => {
    if (typed.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true); setError(null);
    await wait(900);
    setDeleting(false);
    if (kind === 'unconfirmed') setError(DELETE_UNCONFIRMED);
    else if (kind === 'late') setCheck('blocked');
    else setView('deleted');
  };

  const late = kind === 'late';
  const props: DeleteStepsProps = {
    check, step, offerHide, reason, exporting, hide, typed, deleting,
    email: ACCOUNT_CONTACT_EMAIL,
    blocked: late
      ? { text: deleteRefusalMessage('rate_limited'), names: [], code: 'rate_limited' }
      : { text: deleteRefusalMessage('sole_organiser_owner'), names: ['Example Bachata Nights'], code: 'sole_organiser_owner' },
    emailsNote: kind === 'emails' ? <EmailsNote /> : undefined,
    canDelete: typed.trim().toUpperCase() === 'DELETE',
    deleteError: error,
    onRetryCheck: () => setCheck('ok'),
    onBack: () => (step === 1 ? setView('settings') : window.history.back()),
    onContinue,
    onReason: setReason,
    onExport: async () => { setExporting('busy'); await wait(900); setExporting('done'); },
    onAskHide: () => setHide((h) => ({ ...h, asking: true, error: null })),
    onCancelHide: () => setHide((h) => ({ ...h, asking: false, error: null })),
    onHide: async () => {
      setHide((h) => ({ ...h, busy: true, error: null }));
      await wait(900);
      setHide(kind === 'hidefail'
        ? { done: false, asking: true, busy: false, error: 'That didn’t work. Check your connection and try again.' }
        : { done: true, asking: false, busy: false, error: null });
    },
    onUndoHide: async () => { setHide((h) => ({ ...h, busy: true })); await wait(600); setHide({ done: false, asking: false, busy: false, error: null }); },
    onSettings: () => setView('settings'),
    onTyped: setTyped,
    onDelete: () => void onDelete(),
  };

  if (view === 'deleted') {
    return (
      <GlobalLayout breadcrumbs={buildBreadcrumbs('accountDeleted')} showGradientBg={false}>
        <div className="px-4 pb-24 pt-3">
          <div className="mx-auto w-full max-w-md space-y-3">
            <h1 className="text-lg font-bold text-foreground">Your account was deleted</h1>
            <DeletedWords email={ACCOUNT_CONTACT_EMAIL} />
            {/* The rest of the live page, unchanged. */}
            <button type="button" className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-primary px-[16px] text-[14px] font-semibold text-black" onClick={() => navigate(PATH, { replace: true, state: { step: 1 } })}>Sign in to undo</button>
            <p className="text-[13px] text-muted-foreground">You can still browse parties without an account.</p>
            <button type="button" className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-border px-[16px] text-[14px] font-semibold text-foreground">Back to the calendar</button>
          </div>
        </div>
      </GlobalLayout>
    );
  }
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs(view === 'settings' ? 'accountSettings' : 'accountSettings.delete')} showGradientBg={false}>
      <AccountShell testId="settings-shell" homeLink={false}>
        <h1 className={PAGE_TITLE}>{view === 'settings' ? 'Account settings' : 'Delete account'}</h1>
        {view === 'settings' ? <SettingsDeleteCard onOpen={() => { setView('steps'); navigate(PATH, { replace: true, state: { step: 1 } }); }} />
          : view === 'words' ? <Words /> : <DeleteSteps {...props} />}
      </AccountShell>
    </GlobalLayout>
  );
}

// Back must land at the top of the step, not where the demo picker was tapped.
window.history.scrollRestoration = 'manual';

const asked =(new URLSearchParams(location.search).get('case') as Case | null) ?? 's1';

function App() {
  const [kind, setKind] = useState<Case>(asked);
  const [run, setRun] = useState(0);
  const navigate = useNavigate();
  const pick = (k: Case) => { setKind(k); setRun((n) => n + 1); navigate(PATH, { replace: true, state: { step: 1 } });
    // A case that starts further on still has the earlier steps behind it, so Back works.
    for (let n = 2; n <= (STEP_OF[k] ?? 1); n++) { window.history.pushState({ step: n }, ''); navigate(PATH, { replace: true, state: { step: n } }); }
    window.scrollTo(0, 0); };
  return (
    <>
      <AuthProvider><CityProvider><SearchProvider>
        <GlobalHeader />
        <div className="h-[var(--app-header-h,60px)] shrink-0" aria-hidden="true" />
        <main id="main-content"><Page key={run} kind={kind} /></main>
        <GlobalFooter />
      </SearchProvider></CityProvider></AuthProvider>
      {/* The drawing's own picker, under the footer so the screen above reads as the live page would. */}
      <div data-demo style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: '#fff' }}>
        {(Object.keys(CASES) as Case[]).map((k) => (
          <button key={k} type="button" data-k={k} aria-pressed={k === kind} onClick={() => pick(k)}
            style={{ minHeight: 44, padding: '0 12px', borderRadius: 999, border: '1px solid #111', background: k === kind ? '#111' : '#fff', color: k === kind ? '#fff' : '#111', fontWeight: 700, fontSize: 13 }}>{CASES[k]}</button>
        ))}
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[{ pathname: PATH, state: { step: STEP_OF[asked] ?? 1 } }]}><App /></MemoryRouter></QueryClientProvider>,
);
