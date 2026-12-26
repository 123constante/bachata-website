import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { COPY, KINDS, afterKind, backOf, changeKind, parseStoredDraft, DRAFT_STORE_KEY, type CreateKind, type KindInfo } from '@/modules/organiser/p3/new/model';
import { LANDED_PARAM, forgetStoredDraft, readEarlyResume } from '@/modules/organiser/p3/new/useCreateSave';
import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
import { flyerReaderOn, forgetFlyerHandoff } from '@/modules/organiser/p3/new/useFlyerRead';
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

const MAIN: CreateKind[] = ['one_date', 'weekly', 'workshop'];
const MORE: CreateKind[] = ['monthly', 'class_party', 'other_dates', 'course', 'festival', 'online'];
const MAIN_LABEL: Partial<Record<CreateKind, string>> = { workshop: 'Festival or workshop' };

/** Step 1: "What kind of night?" (also reached with no kind chosen yet). */
export function KindTilesStep({ organiserId, pageCount, current, busy = false }: { organiserId: string | null; pageCount: number; current: CreateKind | null; busy?: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const today = useLondonToday();
  const [more, setMore] = useState(false);
  const [flyerOpen, setFlyerOpen] = useState(false);
  const flyerOn = flyerReaderOn();
  const pick = (k: KindInfo) => {
    if (k.deferred) return;
    forgetFlyerHandoff();
    const kept = storedDraft();
    // S2.13 R1: a kind picked on the screen that holds this created draft (its sid on the link) keeps the draft and its sid;
    // B80: another kind too
    const sid = params.get(LANDED_PARAM);
    const held = flags.organiserDraftV2 && !!kept?.created && !!current && !!sid && kept.seriesId === sid;
    if (!held && (!kept || kept.created)) forgetStoredDraft();
    keepForKind(k.kind, held ? sid : null);
    const to = afterKind(k.kind, organiserId, pageCount);
    const url = to.includes('at=form') ? `${to}&step=2` : to;
    navigate(held && sid ? `${url}&${LANDED_PARAM}=${encodeURIComponent(sid)}` : url);
  };
  const tile = (k: KindInfo) => (
    <button key={k.kind} type="button" disabled={!!k.deferred || busy} aria-pressed={current === k.kind} aria-describedby={k.deferred ? `p3-new-why-${k.kind}` : undefined}
      onClick={() => pick(k)} data-testid={`p3-new-kind-${k.kind}`} className="nnt-block wk-block">
      <b>{MAIN_LABEL[k.kind] ?? k.label}</b>
      <small>{k.hint}</small>
      {k.deferred && <small id={`p3-new-why-${k.kind}`}>{k.deferred}</small>}
    </button>
  );
  const back = current ? { to: P3_PATHS.events, label: 'Cancel' } : backOf('kind', '', organiserId, pageCount);
  return (
    <Shell title="What kind of night?" small="New event · step 1 of 4" back={back} testId="p3-new-kind">
      {flyerOn && flyerOpen ? (
        <FlyerStart today={today} organiserId={organiserId} pageCount={pageCount} onBlank={() => setFlyerOpen(false)} />
      ) : (<>
        <div className="wk-blocks" data-testid="p3-steps-kinds">
          {MAIN.map((m) => KINDS.find((k) => k.kind === m)!).map(tile)}
          {more && MORE.map((m) => KINDS.find((k) => k.kind === m)!).map(tile)}
        </div>
        {!more && <button type="button" className="nb-chip wk-wide" onClick={() => setMore(true)} data-testid="p3-steps-more">More kinds</button>}
        <p className="p3-note" role="status" data-testid="p3-steps-kind-note">{busy ? 'Saving your draft\u2026' : COPY.kindNote}</p>
        {flyerOn && <button type="button" className="nb-add" onClick={() => setFlyerOpen(true)} data-testid="p3-new-flyer">Start from a flyer</button>}
      </>)}
    </Shell>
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
