// Presentational pieces of the join journey. No data fetching here: JoinPage decides the step and hands
// each screen its facts and handlers. Every tap target is 44px or more (explicit px: the phone html
// font-size is about 13.5px, so rem sizes render small). Words come from joinCopy only.
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { Skeleton } from '@/components/ui/skeleton';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { OTP_CODE_LENGTH, getPaidStartPath } from '@/lib/auth-otp-routing';
import { acceptedInviteLanding } from '@/modules/organiser/p3/shell/paths';
import { organiserAreaHome, p3AreaLive } from '@/lib/organiserAreaHome';
import { USED_COPY, reasonScreen, type ReasonScreen, type UsedViewer } from '../inviteModel';
import { JOIN_COPY, askForNewLinkLine, doneBody } from './joinCopy';
import type { DeadReason, JoinPreview, JoinStep, JoinStop } from './joinModel';

export const BTN = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50';
export const GHOST = 'inline-flex w-full min-h-[44px] items-center justify-center rounded-xl border border-border px-4 text-[14px] font-medium';
const LINKISH = 'inline-flex min-h-[44px] items-center justify-center self-start text-[14px] font-medium text-primary underline underline-offset-4';
export const FIELD = 'min-h-[48px] w-full rounded-xl border-2 border-foreground/60 bg-card px-3 text-[16px] text-foreground placeholder:text-muted-foreground';
export const WHY = 'min-h-[1em] text-center text-[13px] text-muted-foreground';

/** The one wrapper every step renders: the state machine's visible row. Focus lands on the heading when the step changes. */
export function StepFrame({ step, stop, children }: { step: JoinStep; stop?: JoinStop['kind'] | null; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = ref.current?.querySelector<HTMLElement>('h1, h2');
    if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: false });
  }, [step, stop]);
  return (
    <div ref={ref} className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pb-6 pt-3" data-testid="join-step" data-step={step} data-stop={stop ?? undefined}>
      {children}
    </div>
  );
}

export const Heading = ({ children }: { children: ReactNode }) => <h1 className="text-[22px] font-bold leading-tight outline-none">{children}</h1>;
export const Lead = ({ children, testId }: { children: ReactNode; testId?: string }) => <p className="text-[14px] text-muted-foreground" data-testid={testId}>{children}</p>;

/** Errors live in one polite live region per screen. Always mounted so the announcement happens when text appears. */
export const ErrorLine = ({ id, children }: { id: string; children: ReactNode }) => (
  <p id={id} role="alert" aria-live="polite" className="min-h-[1em] text-[13px] text-destructive" data-testid={`${id}`}>{children}</p>
);

export function Strip({ preview }: { preview: JoinPreview }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-[13px]" data-testid="join-strip">
      <span aria-hidden="true" className="grid h-7 w-7 flex-none place-items-center rounded-full bg-primary/20 text-[12px] font-bold">{(preview.inviterFirstName ?? preview.organiserName).slice(0, 1)}</span>
      <span>{JOIN_COPY.strip(preview.inviterFirstName, preview.organiserName)}</span>
    </div>
  );
}

export function Progress({ n, total, label }: { n: number; total: number; label: string }) {
  return (
    <div className="flex flex-col gap-1" data-testid="join-progress" role="group" aria-label={`Step ${n} of ${total}: ${label}`}>
      <div className="flex justify-between text-[12px] text-muted-foreground"><span>{label}</span><span data-testid="join-progress-count">Step {n} of {total}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: `${Math.round((n / total) * 100)}%` }} /></div>
    </div>
  );
}

/** Person-bound invite: "Hi Papacito" (linking prototype). First name, photo and city only, never an email. */
export function PersonCard({ preview }: { preview: JoinPreview }) {
  const first = preview.person?.firstName ?? 'there';
  const avatar = preview.person?.avatarUrl ?? null;
  const city = preview.person?.city ?? null;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3" data-testid="join-person-card">
      <div className="flex items-center gap-3">
        {avatar ? (
          <img src={avatar} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 flex-none rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="grid h-14 w-14 flex-none place-items-center rounded-full bg-primary/20 text-[22px] font-bold">{first.slice(0, 1)}</span>
        )}
        <div className="min-w-0">
          <p className="text-[17px] font-bold" data-testid="join-person-hi">{JOIN_COPY.person.hi(first)}</p>
          {city && <p className="text-[13px] text-muted-foreground">{city}</p>}
          <span className="mt-1 inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-emerald-300" data-testid="join-person-tag">{JOIN_COPY.person.tag}</span>
        </div>
      </div>
      <p className="text-[13px] text-muted-foreground">{JOIN_COPY.person.body}</p>
    </div>
  );
}

function OrgCard({ preview }: { preview: JoinPreview }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3" data-testid="join-org-card">
      <span aria-hidden="true" className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-primary/20 text-[18px] font-bold">{preview.organiserName.slice(0, 1)}</span>
      <div className="min-w-0">
        <p className="text-[16px] font-bold">{preview.organiserName}</p>
        <p className="text-[13px] text-muted-foreground">{JOIN_COPY.join.card(preview.organiserName)}</p>
      </div>
    </div>
  );
}

export function Checking() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" data-testid="invite-checking">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-16 w-full" />
      <p className="text-[13px] text-muted-foreground" role="status">{JOIN_COPY.checking}</p>
    </div>
  );
}

export function EmailStep({ initial, busy, error, onSend }: { initial: string; busy: boolean; error: string | null; onSend: (typed: string) => void }) {
  const [typed, setTyped] = useState(initial);
  return (
    <form className="flex flex-col gap-2" noValidate onSubmit={(e) => { e.preventDefault(); onSend(typed); }} data-testid="join-email-form">
      <label htmlFor="join-email" className="text-[14px] font-semibold">{JOIN_COPY.email.label}<span className="block text-[13px] font-normal text-muted-foreground">{JOIN_COPY.email.hint}</span></label>
      <input id="join-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={JOIN_COPY.email.placeholder} className={FIELD} value={typed} onChange={(e) => setTyped(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'join-email-error' : 'join-email-why'} data-testid="join-email-input" />
      <ErrorLine id="join-email-error">{error}</ErrorLine>
      <button type="submit" className={BTN} disabled={busy} data-testid="join-send">{busy ? JOIN_COPY.email.sending : JOIN_COPY.email.button}</button>
      <p id="join-email-why" className={WHY} data-testid="join-why">{typed.trim() === '' ? JOIN_COPY.email.why : ''}</p>
    </form>
  );
}

const GROUP = OTP_CODE_LENGTH / 2;

export function CodeStep({ email, verifying, error, notice, cooldown, onVerify, onResend, onChangeEmail }: {
  email: string; verifying: boolean; error: string | null; notice: string | null; cooldown: number;
  onVerify: (code: string) => void; onResend: () => void; onChangeEmail: () => void;
}) {
  const [code, setCode] = useState('');
  return (
    <div className="flex flex-col gap-2" data-testid="join-code-form">
      <Lead testId="join-sent-to">{JOIN_COPY.code.sentTo(email)}</Lead>
      <label htmlFor="join-code" className="text-[14px] font-semibold">{JOIN_COPY.code.label}</label>
      <div className="flex justify-center">
        <InputOTP id="join-code" maxLength={OTP_CODE_LENGTH} value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} onComplete={(v) => onVerify(v)} disabled={verifying} autoFocus autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]*" aria-label={JOIN_COPY.code.label} aria-describedby="join-code-error" containerClassName="gap-1" data-testid="join-code">
          {[0, 1].map((group) => (
            <Fragment key={group}>
              {group === 1 && <div role="separator" aria-hidden="true" className="mx-1 h-0.5 w-2 rounded bg-muted-foreground/50" />}
              <InputOTPGroup className="gap-1">
                {Array.from({ length: GROUP }, (_, i) => <InputOTPSlot key={i} index={group * GROUP + i} className="h-12 w-8 rounded-md border bg-card text-[16px]" />)}
              </InputOTPGroup>
            </Fragment>
          ))}
        </InputOTP>
      </div>
      <ErrorLine id="join-code-error">{error}</ErrorLine>
      {verifying && <p className="text-[13px] text-muted-foreground" role="status">{JOIN_COPY.code.verifying}</p>}
      {notice && <p className="text-[13px] text-foreground" role="status" data-testid="join-code-notice">{notice}</p>}
      <button type="button" className={GHOST} disabled={verifying || cooldown > 0} onClick={onResend} data-testid="join-resend">{cooldown > 0 ? JOIN_COPY.code.resendIn(cooldown) : JOIN_COPY.code.resend}</button>
      <button type="button" className={LINKISH} disabled={verifying} onClick={onChangeEmail} data-testid="join-change-email">{JOIN_COPY.code.change}</button>
    </div>
  );
}

export function JoinStepScreen({ preview, busy, signOutError, onJoin, onNotYou }: { preview: JoinPreview; busy: boolean; signOutError: string | null; onJoin: () => void; onNotYou: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <OrgCard preview={preview} />
      <button type="button" className={BTN} disabled={busy} onClick={onJoin} data-testid="invite-join">{busy ? JOIN_COPY.join.joining : JOIN_COPY.join.button(preview.organiserName)}</button>
      <button type="button" className={LINKISH} disabled={busy} onClick={onNotYou} data-testid="invite-not-you">{JOIN_COPY.join.notYou}</button>
      <ErrorLine id="join-signout-error">{signOutError}</ErrorLine>
    </div>
  );
}

/**
 * Where Done goes, and the state it carries: the ONE landing helper; without an id (or with the area off) the plain
 * home links stay. F-05 (review r1 F1): P3 Home reads `confirmation` and WAITS for its home refetch instead of
 * reading a pre-join "no page" cache and bouncing to Start. Slice U's returning redirect uses the same answer.
 * `getPaid` (the link's `next=get-paid` AND an owner or manager seat, decided by the page): with an organiser id and
 * the area on, Done goes to the Get paid start path instead; with no id it is the plain home, as today.
 */
export function doneTarget(org: string, flags: { organiserP3: boolean; organiserSelfServe: boolean }, organiserId: string | null, getPaid = false): { to: string; state: { confirmation: string } | undefined; getPaid: boolean } {
  const selfServe = flags.organiserSelfServe;
  const toGetPaid = getPaid && selfServe && organiserId != null;
  const to = toGetPaid ? getPaidStartPath(organiserId) : selfServe ? (organiserId ? acceptedInviteLanding(organiserId, flags) : organiserAreaHome(flags)) : '/';
  const state = p3AreaLive(flags) && organiserId ? { confirmation: JOIN_COPY.done.heading(org) } : undefined;
  return { to, state, getPaid: toGetPaid };
}

export function DoneScreen({ org, flags, organiserId, rowsLeft = null, getPaid = false }: { rowsLeft?: number | null; org: string; flags: { organiserP3: boolean; organiserSelfServe: boolean }; organiserId: string | null; getPaid?: boolean }) {
  const selfServe = flags.organiserSelfServe;
  const { to, state, getPaid: toGetPaid } = doneTarget(org, flags, organiserId, getPaid);
  const button = toGetPaid ? JOIN_COPY.done.buttonGetPaid : selfServe ? JOIN_COPY.done.button : JOIN_COPY.done.buttonOff;
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-[14px]" role="status" data-testid="join-done">{JOIN_COPY.done.heading(org)}</div>
      <Lead>{selfServe ? doneBody(rowsLeft) : JOIN_COPY.done.bodyOff}</Lead>
      <Link to={to} state={state} className={BTN} data-testid="join-done-home">{button}</Link>
    </div>
  );
}

export function WrongAccountScreen({ signedInAs, hint, busy, error, onSwitch }: { signedInAs: string; hint: string; busy: boolean; error: string | null; onSwitch: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Heading>{JOIN_COPY.wrongAccount.heading}</Heading>
      <Lead testId="invite-email-hint">{JOIN_COPY.wrongAccount.body(signedInAs, hint)}</Lead>
      <button type="button" className={BTN} disabled={busy} onClick={onSwitch} data-testid="invite-switch-account">{JOIN_COPY.wrongAccount.button}</button>
      <ErrorLine id="join-signout-error">{error}</ErrorLine>
      <Link to="/" className={GHOST} data-testid="invite-home">{JOIN_COPY.home}</Link>
    </div>
  );
}

/** The plain "what to do" line under a dead link's own sentence; nothing for other reasons. */
function NextLine({ reason }: { reason: string }) {
  const line = askForNewLinkLine(reason);
  return line ? <Lead testId="invite-next">{line}</Lead> : null;
}

/** A finished-with link (used / expired / revoked / invalid): why, and "Ask <inviter> for a new one" where that helps. */
export function DeadScreen({ reason, preview, newLink, usedViewer = null, signInHref = null, busy = false, onSwitch }: {
  reason: DeadReason; preview: JoinPreview | null; newLink: ReactNode;
  /** Slice U: who is looking at a USED link (null = not yet known / not used). */
  usedViewer?: UsedViewer | null;
  /** signed_out: the sign-in that returns to this link. */
  signInHref?: string | null;
  busy?: boolean;
  /** other_account: sign out and stay on this link. */
  onSwitch?: () => void;
}) {
  const viewer = reason === 'used' ? usedViewer : null;
  const screen = reasonScreen(reason, { organiserName: preview?.organiserName, inviterFirstName: preview?.inviterFirstName, emailHint: preview?.emailHint, usedViewer: viewer });
  return (
    <div className="flex flex-col gap-2" data-testid="invite-card">
      <Heading>{screen.title}</Heading>
      {screen.body && <Lead testId="invite-body">{screen.body}</Lead>}
      {viewer === 'signed_out' && signInHref && <Link to={signInHref} className={BTN} data-testid="invite-used-sign-in">{USED_COPY.signed_out.button}</Link>}
      {viewer === 'other_account' && onSwitch && <button type="button" className={BTN} disabled={busy} onClick={onSwitch} data-testid="invite-used-switch">{USED_COPY.other_account.button}</button>}
      {!screen.offerNewLink && <NextLine reason={reason} />}
      {screen.offerNewLink && newLink}
      {reason === 'revoked' && <a href={JOIN_COPY.help.url} target="_blank" rel="noopener noreferrer" className={BTN} data-testid="invite-revoked-help">{JOIN_COPY.help.label}</a>}
      {reason === 'invalid' && <a href={JOIN_COPY.unknownLink.url} target="_blank" rel="noopener noreferrer" className={BTN} data-testid="invite-new-link-help">{JOIN_COPY.unknownLink.button}</a>}
      <Link to="/" className={GHOST} data-testid="invite-home">{JOIN_COPY.home}</Link>
    </div>
  );
}

export function NoProfileScreen() {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[12px] font-bold uppercase tracking-widest text-[var(--mut)]" data-testid="invite-stamp">{JOIN_COPY.noProfile.stamp}</p>
      <Heading>{JOIN_COPY.noProfile.heading}</Heading>
      <SetupPromptCard kicker={JOIN_COPY.noProfile.kicker} title={JOIN_COPY.noProfile.title} />
      <Link to="/" className={GHOST} data-testid="invite-home">{JOIN_COPY.noProfile.home}</Link>
    </div>
  );
}

/**
 * A redeem refusal's next action, straight from the shared mapping (reasonScreen), never decided here:
 * the WhatsApp help link, Try again (disabled with its reason when a retry now would only fail again),
 * then the home link.
 */
function ReasonActions({ reason, busy, onRetry, home }: { reason: ReasonScreen; busy: boolean; onRetry: () => void; home: ReactNode }) {
  const blocked = reason.retryBlocked ?? null;
  return (
    <>
      {reason.help && <a href={JOIN_COPY.help.url} target="_blank" rel="noopener noreferrer" className={BTN} data-testid="join-help">{JOIN_COPY.help.label}</a>}
      {reason.action === 'retry' && (
        <>
          <button type="button" className={BTN} disabled={busy || blocked !== null} aria-describedby={blocked ? 'join-retry-why' : undefined} onClick={onRetry} data-testid="join-retry">{JOIN_COPY.network.button}</button>
          {blocked && <p id="join-retry-why" className={WHY} data-testid="join-retry-why">{blocked}</p>}
        </>
      )}
      {home}
    </>
  );
}

/** Refusals and failures, each with what to do next. `onRetry` re-runs the action that failed; `onSwitch` signs out and continues. */
export function StopScreen({ stop, preview, signedInAs, busy, error, onRetry, onSwitch, onDismiss, homeFlags = { organiserP3: false, organiserSelfServe: false } }: {
  stop: JoinStop; preview: JoinPreview | null; signedInAs: string; busy: boolean; error: string | null;
  onRetry: () => void; onSwitch: () => void; onDismiss: () => void;
  /** Where the `unmatched` stop's one link goes (doneTarget's rule). Absent: the public site. */
  homeFlags?: { organiserP3: boolean; organiserSelfServe: boolean };
}) {
  const inviter = preview?.inviterFirstName ?? null;
  const home = <Link to="/" className={GHOST} data-testid="invite-home">{JOIN_COPY.home}</Link>;
  switch (stop.kind) {
    case 'blocked_domain':
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.blockedDomain.heading}</Heading>
          <Lead>{JOIN_COPY.blockedDomain.body}</Lead>
          {stop.locked && <Lead testId="join-locked">{JOIN_COPY.locked(inviter)}</Lead>}
          <a href={JOIN_COPY.blockedDomain.helpUrl} target="_blank" rel="noopener noreferrer" className={BTN} data-testid="join-help">{JOIN_COPY.blockedDomain.help}</a>
          {stop.locked ? home : <button type="button" className={GHOST} onClick={onDismiss} data-testid="join-dismiss">{JOIN_COPY.blockedDomain.button}</button>}
        </div>
      );
    case 'invite_only': {
      // The invited email's mask (a bound link); after a bind that just tied the link, only help can work.
      const hint = stop.locked ? null : preview?.emailHint ?? null;
      // Only help can work: the link is tied to the refused email, or the refused email IS the invited one.
      const onlyHelp = stop.locked || stop.typedInvited === true;
      const help = <a href={JOIN_COPY.inviteOnly.helpUrl} target="_blank" rel="noopener noreferrer" className={onlyHelp ? BTN : GHOST} data-testid="join-help">{JOIN_COPY.inviteOnly.help}</a>;
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.inviteOnly.heading}</Heading>
          <Lead testId="join-invite-only-body">{JOIN_COPY.inviteOnly.body}</Lead>
          {stop.locked ? <Lead testId="join-locked">{JOIN_COPY.locked(inviter)}</Lead>
            : hint ? <Lead testId="join-invite-hint">{JOIN_COPY.inviteSentTo(hint)}</Lead>
            : <Lead>{JOIN_COPY.inviteOnly.noHint}</Lead>}
          {stop.typedInvited && <Lead testId="join-invited-refused">{JOIN_COPY.inviteOnly.invitedRefused}</Lead>}
          {!onlyHelp && <button type="button" className={BTN} onClick={onDismiss} data-testid="join-dismiss">{hint ? JOIN_COPY.inviteOnly.useInvited : JOIN_COPY.inviteOnly.useAnother}</button>}
          {help}
          {onlyHelp && home}
        </div>
      );
    }
    case 'profile_stale':
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.profileStale.heading}</Heading>
          <Lead testId="join-stale-body">{JOIN_COPY.profileStale.body}</Lead>
          <button type="button" className={BTN} disabled={busy} onClick={onRetry} data-testid="join-retry">{JOIN_COPY.profileStale.button}</button>
          {home}
        </div>
      );
    case 'rate_limited': {
      // A code-send limit is "wait a minute", and Try again only returns to the email box (it sends nothing).
      if (stop.from === 'code') {
        return (
          <div className="flex flex-col gap-2">
            <Heading>{JOIN_COPY.rateLimited.heading}</Heading>
            <Lead>{JOIN_COPY.rateLimited.bodyCode}</Lead>
            <button type="button" className={BTN} disabled={busy} onClick={onRetry} data-testid="join-retry">{JOIN_COPY.rateLimited.button}</button>
            {home}
          </div>
        );
      }
      // The redeem limit is an hour (login audit L6): the shared mapping disables Try again and says why.
      const screen = reasonScreen('rate_limited');
      return (
        <div className="flex flex-col gap-2">
          <Heading>{screen.title}</Heading>
          <Lead>{screen.body}</Lead>
          <ReasonActions reason={screen} busy={busy} onRetry={onRetry} home={home} />
        </div>
      );
    }
    case 'network':
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.network.heading}</Heading>
          <Lead>{JOIN_COPY.network.body}</Lead>
          <button type="button" className={BTN} disabled={busy} onClick={onRetry} data-testid="join-retry">{JOIN_COPY.network.button}</button>
          {home}
        </div>
      );
    case 'email_unproven':
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.emailUnproven.heading}</Heading>
          <Lead>{JOIN_COPY.emailUnproven.body}</Lead>
          <button type="button" className={BTN} disabled={busy} onClick={onSwitch} data-testid="invite-switch-account">{JOIN_COPY.emailUnproven.button}</button>
          <ErrorLine id="join-signout-error">{error}</ErrorLine>
          {home}
        </div>
      );
    case 'not_linked':
      return (
        <div className="flex flex-col gap-2">
          <span className="self-start rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-amber-300" data-testid="join-not-linked-tag">{JOIN_COPY.notLinked.tag}</span>
          <Heading>{JOIN_COPY.notLinked.heading}</Heading>
          <Lead testId="join-not-linked-body">{JOIN_COPY.notLinked.body(inviter)}</Lead>
          <p className="rounded-xl border border-border p-3 text-[13px] text-muted-foreground">{JOIN_COPY.notLinked.note}</p>
          <button type="button" className={GHOST} disabled={busy} onClick={onSwitch} data-testid="invite-switch-account">{JOIN_COPY.notLinked.button}</button>
          <ErrorLine id="join-signout-error">{error}</ErrorLine>
        </div>
      );
    case 'unmatched': {
      // Find before create: nothing was created, chosen or redeemed. The one control is the organiser home (the
      // public site while the organiser area is off), named in the copy by its own label.
      const label = homeFlags.organiserSelfServe ? JOIN_COPY.done.button : JOIN_COPY.done.buttonOff;
      const { to } = doneTarget(preview?.organiserName ?? 'the team', homeFlags, null);
      return (
        <div className="flex flex-col gap-2">
          <span className="self-start rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-amber-300" data-testid="join-unmatched-tag">{JOIN_COPY.unmatched.tag}</span>
          <Heading>{JOIN_COPY.unmatched.heading}</Heading>
          <Lead testId="join-unmatched-body">{JOIN_COPY.unmatched.body}</Lead>
          <Lead testId="join-unmatched-tell">{JOIN_COPY.unmatched.tell(inviter)}</Lead>
          <p className="rounded-xl border border-border p-3 text-[13px] text-muted-foreground">{JOIN_COPY.unmatched.note}</p>
          <Lead testId="join-unmatched-next">{JOIN_COPY.unmatched.next(label)}</Lead>
          <Link to={to} className={BTN} data-testid="join-unmatched-home">{label}</Link>
        </div>
      );
    }
    case 'wrong_account':
      return <WrongAccountScreen signedInAs={signedInAs} hint={stop.emailHint ?? preview?.emailHint ?? 'another email'} busy={busy} error={error} onSwitch={onSwitch} />;
    case 'already_bound':
      return (
        <div className="flex flex-col gap-2">
          <Heading>{JOIN_COPY.alreadyBound.heading}</Heading>
          <Lead>{JOIN_COPY.alreadyBound.body(inviter)}</Lead>
          {home}
        </div>
      );
    case 'refused': {
      const screen = reasonScreen(stop.reason, { organiserName: preview?.organiserName, inviterFirstName: inviter, emailHint: stop.emailHint });
      return (
        <div className="flex flex-col gap-2" data-testid="invite-card">
          <Heading>{screen.title}</Heading>
          {screen.body && <Lead testId="invite-body">{screen.body}</Lead>}
          <NextLine reason={stop.reason} />
          <ReasonActions reason={screen} busy={busy} onRetry={onRetry} home={home} />
        </div>
      );
    }
  }
}

