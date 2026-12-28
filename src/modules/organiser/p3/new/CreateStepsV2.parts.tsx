import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { afterKind, changeKind, parseStoredDraft, DRAFT_STORE_KEY, type CreateDraft, type CreateKind } from '@/modules/organiser/p3/new/model';
import { LANDED_PARAM, forgetStoredDraft, readEarlyResume } from '@/modules/organiser/p3/new/useCreateSave';
import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
import { flyerReaderOn, forgetFlyerHandoff } from '@/modules/organiser/p3/new/useFlyerRead';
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
  if (flyerOpen) {
    return (
      <Shell title="Start from a flyer" small="New event &middot; step 1 of 4" back={{ to: P3_PATHS.events, label: 'Cancel' }} testId="p3-new-kind">
        <FlyerStart today={today} organiserId={organiserId} pageCount={pageCount} onBlank={() => setFlyerOpen(false)} />
      </Shell>
    );
  }
  return <WhatAndWhen initial={answersOf(kept)} busy={busy} onNext={next} onFlyer={flyerReaderOn() ? () => setFlyerOpen(true) : undefined} />;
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
