// The delete-account steps. This file only shows what it is given: no reads, no saves, no navigation.
// The page that owns the data passes the facts in and reacts to the taps.
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmailText } from '@/components/account/EmailText';
import { GhostButton, PrimaryButton, SheetView } from '@/modules/organiser/ui';

const PILL =
  'inline-flex min-h-[48px] w-full items-center justify-center rounded-[var(--r-ctl)] bg-[var(--btn)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]';
const OUTLINE =
  'inline-flex min-h-[48px] w-full items-center justify-center rounded-[var(--r-ctl)] border border-[var(--line)] px-[16px] text-[14px] font-semibold text-[var(--fg)] disabled:border-transparent disabled:bg-[var(--card2)] disabled:text-[var(--mut)]';
const DANGER =
  'inline-flex min-h-[48px] w-full items-center justify-center rounded-[var(--r-ctl)] bg-[var(--danger)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] disabled:border-transparent disabled:bg-[var(--card2)] disabled:text-[var(--mut)]';
const LINK = 'inline-flex min-h-[44px] items-center text-[14px] font-semibold text-[var(--fg)] underline underline-offset-2';
const CARD = 'space-y-[8px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]';
const HEAD = 'text-[17px] font-semibold text-[var(--fg)]';
const NOTE = 'text-[13px] text-[var(--mut)]';
const ERR = 'text-[13px] text-[var(--danger)]';
const LIST = 'list-disc space-y-[6px] pl-[20px] text-[14px] text-[var(--fg)]';

export const REASONS = [
  { id: 'messages', label: 'Too many messages' },
  { id: 'stopped', label: 'I don’t dance here any more' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'broken', label: 'Something didn’t work' },
  { id: 'other', label: 'Something else' },
] as const;
export type ReasonId = (typeof REASONS)[number]['id'];

export type DeleteStepNo = 1 | 2 | 3 | 4;

export interface DeleteStepsProps {
  /** Before any step: the account check. */
  check: 'loading' | 'failed' | 'blocked' | 'ok';
  blocked?: { text: string; names: string[]; code: string | null };
  onRetryCheck: () => void;
  step: DeleteStepNo;
  /** The hide offer exists only for a visible dancer profile, so there are 4 steps or 3. */
  offerHide: boolean;
  onBack: () => void;
  onContinue: () => void;
  email: string;
  reason: ReasonId | null;
  onReason: (id: ReasonId) => void;
  /** The several-emails note, when the account has more than one. */
  emailsNote?: ReactNode;
  exporting: 'idle' | 'busy' | 'done' | 'failed';
  onExport: () => void;
  hide: { done: boolean; asking: boolean; busy: boolean; error: string | null };
  onAskHide: () => void;
  onCancelHide: () => void;
  onHide: () => void;
  onUndoHide: () => void;
  onSettings: () => void;
  typed: string;
  onTyped: (v: string) => void;
  canDelete: boolean;
  deleting: boolean;
  deleteError: string | null;
  onDelete: () => void;
}

function Blocked({ text, names, code, email }: { text: string; names: string[]; code: string | null; email: string }) {
  return (
    <div className="space-y-[8px] rounded-[var(--r-card)] border border-[var(--danger)] p-[16px]" data-testid="delete-blocked" data-code={code ?? ''}>
      <p className="text-[14px] text-[var(--fg)]">{text}</p>
      {names.length > 0 && (
        <ul className="list-disc space-y-[4px] pl-[20px] text-[14px] font-semibold text-[var(--fg)]">
          {names.map((n, i) => <li key={`${n}-${i}`}>{n}</li>)}
        </ul>
      )}
      <p className={NOTE}>Need help? Email us at <EmailText email={email} className="font-semibold" />.</p>
    </div>
  );
}

function Progress({ at, of, onBack, busy }: { at: number; of: number; onBack: () => void; busy?: boolean }) {
  return (
    <div className="flex items-center gap-[10px]">
      <button type="button" onClick={onBack} disabled={busy} className="disabled:text-[var(--mut)] inline-flex min-h-[44px] items-center text-[14px] font-semibold text-[var(--fg)]" data-testid="delete-back">
        &lsaquo; Back
      </button>
      <span className="whitespace-nowrap text-[13px] text-[var(--mut)]">Step {at} of {of}</span>
      <span className="flex flex-1 gap-[4px]" aria-hidden="true">
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className="h-[3px] flex-1 rounded-full" style={{ background: i < at ? 'var(--fg)' : 'var(--line)' }} />
        ))}
      </span>
    </div>
  );
}

export function DeleteSteps(p: DeleteStepsProps) {
  const exportButton = (
    <button type="button" className={LINK} onClick={p.onExport} disabled={p.exporting === 'busy'} data-testid="delete-export">
      {p.exporting === 'busy' ? <>Preparing your file&hellip;</> : 'Download my data'}
    </button>
  );
  const exportResult = (
    <>
      {p.exporting === 'done' && <p role="status" className={NOTE}>Your file was saved to this device.</p>}
      {p.exporting === 'failed' && <p role="alert" className={ERR}>We couldn&rsquo;t prepare your file. Check your connection and try again.</p>}
    </>
  );
  const exportBlock = <div>{exportButton}{exportResult}</div>;
  const hideSheet = (
    <SheetView
      open={p.hide.asking}
      onOpenChange={(o) => { if (!o && !p.hide.busy) p.onCancelHide(); }}
      title="Hide your dancer profile"
      testId="settings-disable-sheet"
      footer={
        <div className="space-y-[8px]">
          <PrimaryButton testId="settings-disable-confirm" loading={p.hide.busy} loadingLabel="Hiding" onClick={p.onHide}>Yes, hide it</PrimaryButton>
          <GhostButton disabled={p.hide.busy} onClick={p.onCancelHide}>Keep it visible</GhostButton>
        </div>
      }
    >
      <p className="text-[15px] text-[var(--mut)]">Your profile, including any teacher or DJ page, is hidden until you show it again. Organiser pages stay public.</p>
      {p.hide.error && <p role="alert" className={ERR}>{p.hide.error}</p>}
    </SheetView>
  );

  if (p.check === 'loading') {
    return (
      <div className="space-y-[12px]">
        <Skeleton className="h-[44px] w-full rounded-[var(--r-ctl)]" />
        <p className={NOTE}>Checking whether your account can be deleted...</p>
      </div>
    );
  }
  if (p.check === 'failed') {
    return (
      <div className="space-y-[8px]" data-testid="delete-check-failed">
        <p className={ERR}>We couldn&rsquo;t check your account just now.</p>
        <button type="button" className={OUTLINE} onClick={p.onRetryCheck}>Try again</button>
      </div>
    );
  }
  if (p.check === 'blocked') {
    if (!p.blocked) return null;
    const total = p.offerHide ? 4 : 3;
    // As live: a blocked person can still take a copy of their data or hide their profile.
    return (
      <div className="space-y-[12px]">
        {p.step > 1 && <Progress at={p.step === 4 ? total : p.step} of={total} onBack={p.onBack} />}
        <Blocked {...p.blocked} email={p.email} />
        {exportBlock}
        {p.offerHide && (p.hide.done ? (
          <p role="status" className="text-[14px] text-[var(--fg)]">
            Your profile is hidden.{' '}
            <button type="button" className={LINK} onClick={p.onUndoHide} disabled={p.hide.busy}>{p.hide.busy ? <>Working&hellip;</> : 'Undo'}</button>
          </p>
        ) : (
          <button type="button" className={OUTLINE} onClick={p.onAskHide} data-testid="delete-hide-instead">Hide my profile instead</button>
        ))}
        {p.hide.error && !p.hide.asking && <p role="alert" className={ERR}>{p.hide.error}</p>}
        {hideSheet}
      </div>
    );
  }

  const of = p.offerHide ? 4 : 3;
  const at = p.step === 4 ? of : p.step;
  const enter = (e: React.FormEvent) => {
    e.preventDefault();
    p.onDelete();
  };

  return (
    // The button bar is pinned to the bottom of the phone, so the way on never needs scrolling.
    // Keyboard up: the bar moves up under the field, or an iPhone keyboard would cover the Delete button.
    <div data-keyboard-scope className="flex min-h-[calc(100dvh-var(--app-header-h,60px)-170px)] flex-col gap-[12px] [[data-keyboard-open]_&]:min-h-0">
      <Progress at={at} of={of} onBack={p.onBack} busy={p.deleting} />

      {p.step === 1 && (
        <section className={CARD}>
          <h2 className={HEAD}>Why are you leaving?</h2>
          <p className={NOTE}>Optional.</p>
          <div role="radiogroup" aria-label="Why are you leaving?" className="space-y-[8px]">
            {REASONS.map((r) => {
              const on = p.reason === r.id;
              return (
                <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => p.onReason(r.id)}
                  className={`flex min-h-[48px] w-full items-center gap-[10px] rounded-[var(--r-ctl)] border px-[14px] text-left text-[14px] text-[var(--fg)] ${on ? 'border-[var(--fg)] bg-[var(--card2)] font-semibold' : 'border-[var(--line)]'}`}>
                  <span aria-hidden="true" className="h-[16px] w-[16px] shrink-0 rounded-full border-2" style={{ borderColor: on ? 'var(--btn)' : 'var(--mut)', background: on ? 'var(--btn)' : 'transparent' }} />
                  {r.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {p.step === 2 && (
        <>
          {p.emailsNote}
          <section className={CARD} data-testid="delete-lost">
            {/* On the heading row so the pinned button never covers it on a small phone. */}
            <div className="flex flex-wrap items-center justify-between gap-x-[12px]">
              <h2 className={HEAD}>Before you go</h2>
              {exportButton}
            </div>
            {exportResult}
            <ul className={LIST}>
              <li>This hides your account. It does not erase your data. For a full erase, ask us at <EmailText email={p.email} className="font-semibold" />.</li>
              <li>You are signed out on every device.</li>
              <li>Sign in within 30 days to undo it. Your account and profile come back; raffle entries and wins do not.</li>
              <li>If you hid your profile, it stays hidden until you show it again.</li>
              <li>You leave the raffle. An unused free entry is cancelled.</li>
              <li>Tickets you bought still get you in. Keep the email with the QR. Nothing is refunded. Within 30 days, signing in to see My tickets undoes the delete.</li>
              <li>You stay on guest lists, but we will not email you if one is cancelled.</li>
              <li>Organiser, videographer and vendor pages stay public.</li>
            </ul>
          </section>
        </>
      )}

      {p.step === 3 && (
        <>
          <section className={CARD}>
            <h2 className={HEAD}>{p.hide.done ? 'Profile hidden' : 'Hide instead?'}</h2>
            {p.hide.done ? (
              <p role="status" className="text-[14px] text-[var(--fg)]">
                Your profile is hidden. Your account is not deleted.{' '}
                <button type="button" className={LINK} onClick={p.onUndoHide} disabled={p.hide.busy}>{p.hide.busy ? <>Working&hellip;</> : 'Undo'}</button>
              </p>
            ) : (
              <>
                <p className="text-[14px] text-[var(--fg)]">Hides your profile, including any teacher or DJ page. Your account stays, and you can show it again any time.</p>
                <p className={NOTE}>Organiser pages stay public.</p>
              </>
            )}
            {p.hide.error && !p.hide.asking && <p role="alert" className={ERR}>{p.hide.error}</p>}
          </section>
          {hideSheet}
        </>
      )}

      {p.step === 4 && (
        <form className={CARD} onSubmit={enter}>
          <h2 className={HEAD}>Delete my account</h2>
          <label htmlFor="delete-type-input" className="block text-[13px] font-semibold text-[var(--fg)]">Type DELETE to confirm</label>
          <input id="delete-type-input" value={p.typed} onChange={(e) => p.onTyped(e.target.value)} autoCapitalize="characters" autoCorrect="off"
            autoComplete="off" spellCheck={false} enterKeyHint="done" data-testid="delete-type-input"
            className="min-h-[44px] w-full rounded-[var(--r-ctl)] border border-[var(--line)] bg-[var(--bg)] px-[12px] text-[16px] text-[var(--fg)]" />
        </form>
      )}

      <div data-keyboard-results data-keyboard-keep className="sticky bottom-0 z-10 mt-auto space-y-[8px] border-t border-[var(--line)] bg-[var(--bg)] py-[10px]">
        {p.step === 1 && <button type="button" className={PILL} onClick={p.onContinue}>Continue deleting</button>}
        {p.step === 2 && <button type="button" className={PILL} onClick={p.onContinue}>Continue deleting</button>}
        {p.step === 3 && (
          <>
            {p.hide.done ? (
              <button type="button" className={OUTLINE} onClick={p.onSettings}>Back to settings</button>
            ) : (
              <button type="button" className={OUTLINE} onClick={p.onAskHide} data-testid="delete-hide-instead">Hide my profile instead</button>
            )}
            <button type="button" className={OUTLINE} onClick={p.onContinue}>Continue deleting</button>
          </>
        )}
        {p.step === 4 && (
          <>
            <button type="button" className={DANGER} disabled={!p.canDelete || p.deleting} onClick={p.onDelete} data-testid="delete-confirm">
              {p.deleting ? <>Deleting&hellip;</> : 'Delete my account'}
            </button>
            {!p.canDelete && !p.deleting && <p className={NOTE} data-testid="delete-confirm-reason">The button works once you type DELETE.</p>}
            {p.deleteError && <p role="alert" className={ERR} data-testid="delete-error">{p.deleteError}</p>}
          </>
        )}
      </div>
    </div>
  );
}

/** The delete card on Account settings, reworded. */
export function SettingsDeleteCard({ onOpen }: { onOpen: () => void }) {
  return (
    <section className={CARD} data-testid="settings-delete">
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">Delete account</h2>
      <p className={NOTE}>Deleting hides your account and profile at once. Organiser pages stay public. Sign in within 30 days to undo it.</p>
      <button type="button" className={OUTLINE} onClick={onOpen} data-testid="settings-delete-link">Delete account</button>
    </section>
  );
}

/** The words on /account/deleted, reworded. */
export function DeletedWords({ email }: { email: string }) {
  return (
    <p className="text-[14px] text-foreground" data-testid="account-deleted-copy">
      Your account is hidden now, and you&rsquo;re signed out. Organiser, videographer and vendor pages stay public. Sign in within 30 days to
      undo. After that it stays hidden; ask us at <EmailText email={email} className="font-semibold" /> for a full erase.
    </p>
  );
}
