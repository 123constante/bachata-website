import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { afterKind, changeKind, parseStoredDraft, DRAFT_STORE_KEY, type CreateDraft, type CreateKind } from '@/modules/organiser/p3/new/model';
import { LANDED_PARAM, forgetStoredDraft, readEarlyResume } from '@/modules/organiser/p3/new/useCreateSave';
import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
import { flyerReaderOn, forgetFlyerHandoff, offerFlyerCourses } from '@/modules/organiser/p3/new/useFlyerRead';
import { useAuth } from '@/hooks/useAuth';
import { ForContext } from '@/modules/organiser/p3/new/forStore';
import { CAN_CREATE_ROLES, QUOTA_COPY } from '@/modules/organiser/p3/new/serverDraft';
import { dropCourse, keptCourses, leftWords } from '@/modules/organiser/p3/new/course/useCourseSave';
import { StartFlyer } from '@/modules/organiser/p3/new/course/views/StartFlyer';
import type { StartAnswers } from '@/modules/organiser/p3/new/course/views/StartParts';
import { StartTile } from '@/modules/organiser/p3/new/course/views/StartTile';
import { useOnline } from '@/modules/organiser/ui/StateKit';
import { useOrganiserChoice } from '@/modules/organiser/switch/useOrganiserChoice';
import { answersOf, saveAnswers } from '@/modules/organiser/p3/new/stepOneModel';
import { WhatAndWhen, type Every, type How } from '@/modules/organiser/p3/new/WhatAndWhen';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';

/** A labelled field: small label above, the control, then an optional note line. */
export function Field({ label, htmlFor, note, children }: { label: string; htmlFor?: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="p3-field">{label}</label>
      {children}
      {note}
    </div>
  );
}

export function Shell({ title, small, back, children, testId }: { title: string; small: string; back: { to: string; label: string }; children: ReactNode; testId: string }) {
  return (
    <main className="p3-main" data-testid={testId}>
      <WeekShell back={back.label} to={back.to} backTestId="org-back" title={title} small={small} data-testid="p3-steps-look">{children}</WeekShell>
    </main>
  );
}

export function storedDraft() {
  try { return parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY)); } catch { return null; }
}

/**
 * B80: another kind takes the stored draft over, so what was typed (and its server draft) stays. A created draft only when
 * picked on its own screen (`landedId`, R2-2); one a Save half finished keeps its kind (its dates may be on the server).
 */
export function keepForKind(kind: CreateKind, landedId: string | null) {
  const kept = storedDraft();
  if (!kept || kept.kind === kind) return;
  if (kept.created && (kept.seriesId !== landedId || readEarlyResume(kept.seriesId)?.coverLeft)) return;
  try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(changeKind(kept, kind))); } catch { /* storage off */ }
}

/**
 * Step 1: "How often?". Reached with no kind yet, and again by Back from step 2 (`current`: the draft on that screen).
 * `onDraft`: the screen under it takes the new draft when its kind stays the same, so nothing has to open again.
 */
export function HowOftenStep({ organiserId, pageCount, current = null, busy = false, onDraft }: {
  organiserId: string | null; pageCount: number; current?: CreateDraft | null; busy?: boolean; onDraft?: (d: CreateDraft) => void;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const today = useLondonToday();
  const [flyerOpen, setFlyerOpen] = useState(false);
  const forAnother = useContext(ForContext) !== null;
  const [stored] = useState(storedDraft);
  // S2.13 R1: a created draft goes on only on the screen that holds it (its sid on the link); any other way in starts a new one (R2-2)
  const sid = params.get(LANDED_PARAM);
  const [reopened] = useState(() => (!current && stored?.created && !!sid && stored.seriesId === sid ? stored : null));
  const kept = current ?? reopened ?? (stored?.created ? null : stored);
  const next = (a: { how: How; every: Every }) => {
    forgetFlyerHandoff();
    if (!kept) forgetStoredDraft();
    const d = saveAnswers(kept, a);
    try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...d, ...(organiserId ? { organiserId } : {}) })); } catch { /* storage off: Next still works */ }
    if (current && d.kind === current.kind) onDraft?.(d);
    const to = afterKind(d.kind, organiserId, pageCount);
    const url = flags.organiserLookCreate && to.includes('at=form') ? `${to}&step=2` : to;
    navigate(kept?.created && sid ? `${url}&${LANDED_PARAM}=${encodeURIComponent(sid)}` : url);
  };
  // A course can only be started as something new, on a page of one's own.
  const courses = !forAnother && !kept?.created;
  useEffect(() => {
    offerFlyerCourses(courses && flyerOpen);
    return () => offerFlyerCourses(false);
  }, [courses, flyerOpen]);
  if (flyerOpen && courses) {
    return (
      <StartFlyer onBack={() => setFlyerOpen(false)}>
        <FlyerStart today={today} organiserId={organiserId} pageCount={pageCount} onBlank={() => setFlyerOpen(false)} />
      </StartFlyer>
    );
  }
  if (flyerOpen) {
    return (
      <Shell title="Start from a flyer" small="New event &middot; step 1 of 4" back={{ to: P3_PATHS.events, label: 'Cancel' }} testId="p3-new-kind">
        <FlyerStart today={today} organiserId={organiserId} pageCount={pageCount} onBlank={() => setFlyerOpen(false)} />
      </Shell>
    );
  }
  const onFlyer = flyerReaderOn() ? () => setFlyerOpen(true) : undefined;
  if (courses) return <StartNew initial={answersOf(kept)} busy={busy} organiserId={organiserId} onNext={next} onFlyer={onFlyer} />;
  return <WhatAndWhen initial={answersOf(kept)} busy={busy} onNext={next} onFlyer={onFlyer} />;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Step 1 of something new: the three answers of today and "A course", with the courses left unfinished above them. */
function StartNew({ initial, busy, organiserId, onNext, onFlyer }: {
  initial: ReturnType<typeof answersOf>; busy: boolean; organiserId: string | null; onNext: (a: { how: How; every: Every }) => void; onFlyer?: () => void;
}) {
  const navigate = useNavigate();
  const online = useOnline();
  const user = useAuth().user?.id;
  const { home, organisers, selected } = useOrganiserChoice();
  const [value, setValue] = useState<StartAnswers>({ how: initial.how ?? undefined, every: initial.every ?? undefined });
  const [, redraw] = useState(0);
  const [dayAgo] = useState(() => Date.now() - DAY_MS);
  const page = organisers.find((o) => o.id === organiserId) ?? selected;
  const series = page?.series ?? [];
  // One on the site that is live, ended or deleted by now is finished here too (a list older than the course knows nothing yet).
  const over = (id: string, touched: number) => home.dataUpdatedAt > touched && series.find((s) => s.id === id)?.lifecycle_status !== 'draft';
  const left = keptCourses(user, page?.id).filter((k) => !k.server || !over(k.id, k.touched)).map((k) => ({
    key: k.id, ...leftWords(k),
    onOpen: () => navigate(k.server ? P3_PATHS.event(k.id) : P3_PATHS.createCourse(k.org, k.id)),
    onThrow: k.server || !user ? undefined : () => { dropCourse(user, k.id); redraw((x) => x + 1); },
  }));
  const see = { button: 'See my events', onTap: () => navigate(P3_PATHS.events) };
  // The server's own two limits (25 open, 20 in 24 hours), said before anything is typed.
  const stop = value.how !== 'course' || !page ? undefined
    : !CAN_CREATE_ROLES.includes(page.role) ? { ...see, title: `You cannot add events to ${page.name}.`, line: 'Ask its owner to make you a manager.' }
      : series.filter((s) => s.lifecycle_status !== 'archived' && s.lifecycle_status !== 'ended').length >= 25 ? { ...see, title: QUOTA_COPY.open, button: QUOTA_COPY.deleteLink }
        : series.filter((s) => Date.parse(s.created_at) > dayAgo).length >= 20 ? { ...see, title: QUOTA_COPY.daily } : undefined;
  return (
    <StartTile value={value} onChange={setValue} status={busy ? 'saving' : online ? 'idle' : 'offline'} left={left} stop={stop} onFlyer={onFlyer}
      forPage={organisers.length > 1 && page ? { name: page.name, onChange: () => navigate(P3_PATHS.create) } : undefined}
      onSignIn={() => undefined} onBack={() => navigate(P3_PATHS.events)}
      onNext={() => {
        if (value.how === 'course') { if (page) navigate(P3_PATHS.createCourse(page.id)); return; }
        if (value.how) onNext({ how: value.how, every: value.every ?? 'week' });
      }} />
  );
}

/**
 * P761: puts the phone-Back guard entry on top of history, unless it is there already. History decides, never a ref: the
 * entry may have been used up while nothing was listening. A guard the router has since replaced (the link gaining `sid`)
 * has lost the mark but keeps an empty `idx`, and is still a guard, so two are never stacked. False: history is off.
 */
export function pushLeaveGuard(): boolean {
  try {
    const s = window.history.state as { p3LeaveGuard?: number; idx?: number | null } | null;
    if (!(s && (s.p3LeaveGuard === 1 || ('idx' in s && s.idx == null)))) window.history.pushState({ p3LeaveGuard: 1 }, '');
    return true;
  } catch { return false; }
}

/**
 * P787: the guard entry outlives what it guarded (typed, then cleared; a sheet opened and shut), so the next phone Back only
 * used the entry up and nothing moved. While nothing is guarded, a Back that leaves the same screen showing goes back once more.
 */
export function useSpentGuard(guardNow: boolean, guardOn: { current: boolean }): void {
  const was = useRef('');
  useEffect(() => { was.current = screenNow(); });
  useEffect(() => {
    if (guardNow) return undefined;
    const onPop = () => {
      const s = window.history.state as { p3LeaveGuard?: number } | null;
      if (!guardOn.current || s?.p3LeaveGuard === 1 || screenNow() !== was.current) return;
      guardOn.current = false;
      window.history.back();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [guardNow, guardOn]);
}
const screenNow = () => `${window.location.pathname} ${new URLSearchParams(window.location.search).get('step') ?? ''}`;
