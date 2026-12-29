// =============================================================================
// RaffleEntryDialog — public raffle entry form.
// Bottom-sheet-style modal (mobile-first via shadcn/radix Dialog).
// Calls public.submit_raffle_entry via the anon Supabase client.
//
// 2026-06-12 — WhatsApp verification. Winners are contacted ONLY on WhatsApp,
// so after a successful entry we send a WhatsApp confirmation (the
// raffle-send-confirmation edge fn) and poll while Meta's delivery webhook
// settles:
//   verified → "You're in — check WhatsApp!" (confetti)
//   failed   → back to the form with a recoverable "no WhatsApp on that
//              number" banner; the entry is NOT marked entered, the user
//              corrects the number and resubmits
//   skipped/timeout/infra-dark → neutral success (legacy behaviour) — the
//              raffle never breaks because WhatsApp is down
//
// onSubmitted() (which sets the per-event "entered" sessionStorage flag in the
// parent tiles) fires ONLY on ack/verified/neutral — never on a failed
// verification, so the lever stays available for the retry.
// =============================================================================

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { triggerMicroConfetti } from '@/lib/confetti';
import { clearRafflePoolJoined, getRaffleSessionId, markRafflePoolJoined } from '@/lib/raffleSession';
import { sendWaConfirmation, pollWaVerifyStatus, sendPoolWaConfirm, pollPoolWaStatus } from '@/lib/raffleWaVerify';
import { clearRafflePoolEntry, rafflePoolEntryIsFor, saveRafflePoolEntry } from '@/hooks/useRaffleEventBox';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
// The phone field (the shared PhoneInput + its country list) loads when the dialog
// opens, not with /event: shared with the dancer app and organiser screens since
// invite W2, it was one more first-load chunk on the event page (bundle budget).
const RafflePhoneInput = lazyWithRetry(() => import('./RafflePhoneInput').then((m) => ({ default: m.RafflePhoneInput })));
// Redesign (/raffles) only: the same shared field, with a placeholder and an error line the dialog owns.
const RedesignPhoneInput = lazyWithRetry(() => import('@/components/forms/PhoneInput').then((m) => ({ default: m.PhoneInput })));
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { loadRaffleTimelineFonts } from '@/components/raffles/raffleTimelineFonts';
import '@/components/raffles/raffleTimeline.css';
import { Sparkles } from 'lucide-react';

type RoleChoice = 'Leader' | 'Follower' | 'Both';
const ROLE_CHOICES: readonly RoleChoice[] = ['Leader', 'Follower', 'Both'];
const ROLE_VALUES: Record<RoleChoice, string> = { Leader: 'Leader', Follower: 'Follower', Both: 'Lead and Follow' };

/**
 * B68: the line for an ok reply that did not save. `saved: false` carries the role the server still holds;
 * no `saved` key means this session does not own the entry, so nothing is claimed either way.
 */
function roleNotSavedLine(reply: { saved?: boolean; role?: string | null } | null | undefined): string {
  if (typeof reply?.saved !== 'boolean') return 'We can\u2019t check your choice from here.';
  const stored = ROLE_CHOICES.find((c) => ROLE_VALUES[c] === reply.role);
  return stored
    ? `Not changed. You are still down as ${stored}. Try again later.`
    : 'Not saved yet. Try again later.';
}

interface RaffleEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Required unless flags.raffleV2 is ON (the pool join sends no event id). */
  eventId?: string;
  consentVersion: string | null;
  onSubmitted: () => void;
  /** /raffles redesign look (black + orange sheet). Look only: same logic. */
  redesign?: boolean;
  /** Redesign only: the night the person picked, for the "You picked ..." line. */
  nightName?: string;
  /** A course: nightName is class 1's date, and the words are about draws, not events. */
  isCourse?: boolean;
  /** WhatsApp later said it could not reach this phone's last number (useRaffleUnreachable). */
  unreachable?: boolean;
}

const UNREACHABLE = 'We could not send a WhatsApp to that number, so it is not in the draw.';
const OFFLINE = 'No internet. Check your connection and try again.';
const SERVER_FAULT = 'Something went wrong on our side. Try again.';
const HEADSUP = 'Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!';
const NO_PHONE = 'Add your mobile number to enter.';
const BAD_PHONE = 'That does not look like a UK phone number. Try it like 07123 456789.';
const ACK_IN = { title: 'You\u2019re in!', body: 'We\u2019ll message you on WhatsApp if you win. Good luck!', emoji: '\u{1F389}', testId: 'raffle-already-in' };
const ACK_WON = { title: 'You\u2019ve won!', body: 'Check WhatsApp for your prize link.', emoji: '\u{1F3C6}', testId: 'raffle-already-won' };
const ARROW = <span aria-hidden="true">&rarr;</span>;

/** One copy of the words, for the event page box and the /raffles page. Sits inside a Timeline (.rtl-d) screen. */
export const RaffleUnreachableNote = ({ onTry }: { onTry?: () => void }) => (
  <div role="alert" data-testid="raffle-unreachable" className="band">
    {UNREACHABLE}
    {onTry && <button type="button" onClick={onTry}>Try another number {ARROW}</button>}
  </div>
);

type SubmitResponse =
  | { ok: true; entry_id: string }
  | { ok: false; reason: string };

type PoolJoinResponse =
  | { ok: true; pool_id?: string; already_in?: boolean; wa_failed?: boolean }
  | { ok: false; reason: string };

type Phase =
  | 'form'              // input form (also re-entered after a WhatsApp failure)
  | 'submitting'        // submit_raffle_entry in flight
  | 'confirming'        // entry created; sending WhatsApp confirmation + polling
  | 'success_verified'  // webhook confirmed delivery — number has WhatsApp
  | 'success_neutral'   // skipped / timeout / infra dark — entered, unconfirmed
  | 'ack';              // already_entered / already_won info state

// Map structured backend reason codes to user-facing strings.
function messageForReason(reason: string): { text: string; toast: 'error' | 'success' } {
  switch (reason) {
    case 'name_required':
      return { text: 'Please enter your first name', toast: 'error' };
    case 'name_too_long':
      return { text: 'Name is too long (max 80 characters)', toast: 'error' };
    case 'phone_invalid':
      return { text: 'Please enter a valid phone number with country code', toast: 'error' };
    case 'consent_required':
      return { text: 'You must agree to the privacy terms', toast: 'error' };
    case 'removed':
      return { text: "You can't enter this raffle.", toast: 'error' };
    case 'event_not_found':
      return { text: 'Sorry, this event is no longer available', toast: 'error' };
    case 'raffle_not_enabled':
      return { text: 'Raffle is not active for this event', toast: 'error' };
    case 'cutoff_passed':
      return { text: 'Entries have closed for this raffle', toast: 'error' };
    case 'rate_limited':
      return { text: 'Too many entries on this wifi. Use mobile data, or try again in an hour.', toast: 'error' };
    case 'rate_limited_number':
      return { text: 'Too many tries with this number. Try again in 15 minutes.', toast: 'error' };
    case 'already_entered':
      return { text: "You've already entered this raffle 🎉", toast: 'success' };
    case 'already_won_this_event':
      return { text: "You've already won this raffle! Come back next week 🎉", toast: 'success' };
    default:
      return { text: 'Could not submit entry. Please try again.', toast: 'error' };
  }
}

function tryVibrate(pattern: number[] | number) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch { /* no-op */ }
}

export const RaffleEntryDialog: React.FC<RaffleEntryDialogProps> = ({
  open,
  onOpenChange,
  eventId,
  consentVersion,
  onSubmitted,
  redesign = false,
  nightName,
  isCourse = false,
  unreachable = false,
}) => {
  useEffect(() => { if (redesign) loadRaffleTimelineFonts(); }, [redesign]);
  const [phoneE164, setPhoneE164] = useState('');
  const [phoneValid, setPhoneValid] = useState(false);
  const [consent, setConsent] = useState(false);
  // D5: unticked by default -- a pre-ticked box is not valid consent under UK
  // PECR/GDPR. Separate from `consent` (which just permits storing the number
  // for THIS entry); this one asks to be messaged about future prizes/events.
  const [futurePrizesOptIn, setFuturePrizesOptIn] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [waFailed, setWaFailed] = useState(false);
  const [neutralVariant, setNeutralVariant] = useState<'sent_unconfirmed' | 'no_claim'>('no_claim');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  // Redesign: a refusal is said under the number, which stays typed. The old sheet keeps its toast.
  const [formError, setFormError] = useState<string | null>(null);
  const fail = (text: string) => { if (redesign) setFormError(text); else toast.error(text); };
  const [shaking, setShaking] = useState(false);
  const [roleTapped, setRoleTapped] = useState<RoleChoice | null>(null);
  const [roleError, setRoleError] = useState(false);
  const [roleSaved, setRoleSaved] = useState(false);
  const [roleNote, setRoleNote] = useState<string | null>(null);
  const roleTapSeq = useRef(0);
  const [ackState, setAckState] = useState<{ title: string; body: string; emoji: string; testId?: string } | null>(null);

  // Invalidates in-flight confirmation work when the dialog closes/reopens —
  // a stale poll must never flip state under a new attempt.
  const generationRef = useRef(0);
  const phaseRef = useRef<Phase>('form');
  phaseRef.current = phase;

  // Reset form on close so reopens start clean. Keep the sessionId (it's a
  // persistent dedup token), don't rotate it here.
  useEffect(() => {
    if (!open) {
      generationRef.current += 1;
      roleTapSeq.current += 1; // a role reply still on its way belongs to the closed entry
      const t = window.setTimeout(() => {
        setPhoneE164('');
        setPhoneValid(false);
        setConsent(false);
        setFuturePrizesOptIn(false);
        setHoneypot('');
        setPhase('form');
        setWaFailed(false);
        setNeutralVariant('no_claim');
        setAckState(null);
        setPhoneError(null);
        setFormError(null);
        setRoleTapped(null);
        setRoleError(false);
        setRoleNote(null);
      }, 200);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const canSubmit = useMemo(
    () => phase === 'form' && (redesign || phoneValid) && (flags.raffleV2 || consent),
    [phase, phoneValid, consent, redesign],
  );

  const redesignDone = redesign && (phase === 'success_verified' || phase === 'success_neutral');

  // One-tap dance role after entry. Never blocks closing; a failed save keeps the tap selected.
  const tapRole = async (choice: RoleChoice) => {
    const seq = ++roleTapSeq.current;
    setRoleTapped(choice);
    setRoleError(false);
    setRoleSaved(false);
    setRoleNote(null);
    try {
      const res = await rpcLoose('raffle_set_entry_role_v1', {
        p_phone_e164: phoneE164,
        p_role: ROLE_VALUES[choice],
        p_session_id: getRaffleSessionId(),
        p_honeypot: '',
      });
      if (seq !== roleTapSeq.current) return; // a newer tap owns the result
      const reply = res?.data as { ok?: boolean; saved?: boolean; role?: string | null } | null | undefined;
      if (res?.error || reply?.ok === false) setRoleError(true);
      else if (reply?.saved === true) setRoleSaved(true);
      else setRoleNote(roleNotSavedLine(reply));
    } catch {
      if (seq === roleTapSeq.current) setRoleError(true);
    }
  };

  // The ONE place the dialog says "this person is in". The pool's joined mark is saved here and
  // never earlier, so a number WhatsApp cannot reach leaves Enter on offer after a reload.
  const confirmEntered = () => {
    if (flags.raffleV2) markRafflePoolJoined();
    onSubmitted();
  };

  // WhatsApp cannot reach the number: back to the form (typed number kept), not in the draw.
  const showWaFailed = () => {
    // Told here and now, so nothing is left to say on the next visit.
    if (flags.raffleV2) { clearRafflePoolJoined(); clearRafflePoolEntry(); }
    setPhase('form');
    setWaFailed(true);
  };

  const celebrate = (kind: 'verified' | 'neutral') => {
    if (redesign) {
      // The redesign sheet shows its own "You're in!" card with a Done button; the page does the confetti.
      tryVibrate([100, 50, 100]);
      confirmEntered();
      return;
    }
    tryVibrate([100, 50, 100]);
    triggerMicroConfetti(window.innerWidth / 2, window.innerHeight / 2, {
      particleCount: 80,
      spread: 70,
      colors: ['#B38A4E', '#F5D563', '#D8CCB0', '#ffd700', '#ff9500'],
    });
    toast.success(kind === 'verified' ? "You're in — check WhatsApp! 🎉" : "You're in! Good luck 🎉");
    confirmEntered();
    window.setTimeout(() => onOpenChange(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (redesign && !phoneValid) {
      setPhoneError(phoneE164 ? BAD_PHONE : NO_PHONE);
      setShaking(true);
      document.getElementById('raffle-phone')?.focus();
      return;
    }

    setPhase('submitting');
    setWaFailed(false);
    setFormError(null);
    const sessionId = getRaffleSessionId();
    const generation = generationRef.current;

    if (flags.raffleV2) {
      const res = await rpcLoose('raffle_join_pool_v1', {
        p_first_name: '—',
        p_phone: phoneE164,
        p_consent_version: consentVersion ?? 'v1',
        p_session_id: sessionId,
        p_honeypot: honeypot || null,
      });
      if (generation !== generationRef.current) return;
      if (res.error) {
        setPhase('form');
        // 'load' (the client never downloaded) is almost always the connection.
        fail(res.error.kind === 'server' ? SERVER_FAULT : OFFLINE);
        return;
      }
      const joined = res.data as PoolJoinResponse;
      if (!joined?.ok) {
        const poolReason = (joined as { reason?: string })?.reason ?? '';
        if (poolReason === 'already_won_this_event') {
          setPhase('ack');
          setAckState(ACK_WON);
          // Not onSubmitted(): a winner is no longer "in for every night".
          return;
        }
        setPhase('form');
        // Nothing closes the pool: 'cutoff_passed' (old per-event wording) is never shown here.
        fail(messageForReason(poolReason === 'cutoff_passed' ? '' : poolReason).text);
        return;
      }
      // This entry replaces the one remembered on this phone; useRaffleUnreachable reads it next visit.
      // already_in comes back with no pool_id: keep the remembered entry only if it is for this number.
      if (joined.pool_id) saveRafflePoolEntry(joined.pool_id, sessionId, phoneE164);
      else if (!joined.already_in || !rafflePoolEntryIsFor(phoneE164)) clearRafflePoolEntry();
      if (joined.already_in) {
        // Absent on an older server: treated as reachable.
        if (joined.wa_failed === true) { showWaFailed(); return; }
        setPhase('ack');
        setAckState(ACK_IN);
        confirmEntered();
        return;
      }
      const poolId = joined.pool_id;
      if (!poolId) {
        setPhase('success_neutral');
        celebrate('neutral');
        return;
      }
      setPhase('confirming');
      const sent = await sendPoolWaConfirm(poolId, sessionId);
      if (generation !== generationRef.current) {
        // Closed while confirming: they were counted in. A later "failed" takes the mark back.
        if (sent === 'failed' || (sent === 'sent' && (await pollPoolWaStatus(poolId, sessionId)) === 'failed')) clearRafflePoolJoined();
        return;
      }
      if (sent === 'failed') { showWaFailed(); return; }
      if (sent !== 'sent') {
        setNeutralVariant('no_claim');
        setPhase('success_neutral');
        celebrate('neutral');
        return;
      }
      const poolVerdict = await pollPoolWaStatus(poolId, sessionId);
      if (generation !== generationRef.current) {
        if (poolVerdict === 'failed') clearRafflePoolJoined();
        return;
      }
      if (poolVerdict === 'verified') { clearRafflePoolEntry(); setPhase('success_verified'); celebrate('verified'); }
      else if (poolVerdict === 'failed') showWaFailed();
      else if (poolVerdict === 'skipped') { setPhase('success_neutral'); celebrate('neutral'); }
      // No answer yet: not marked as entered, so Enter stays on offer (useRaffleUnreachable marks it later).
      else { setNeutralVariant('sent_unconfirmed'); setPhase('success_neutral'); }
      return;
    }

    const { data, error, status } = await supabase.rpc('submit_raffle_entry', {
      p_event_id: eventId ?? '',
      p_first_name: '—',
      p_phone_e164: phoneE164,
      p_consent_version: consentVersion ?? 'v1',
      p_honeypot: honeypot || null,
      p_session_id: sessionId,
      p_future_prizes_opt_in: futurePrizesOptIn,
    });
    if (generation !== generationRef.current) return; // dialog closed mid-flight

    if (error) {
      setPhase('form');
      // status 0 = the request never reached the server.
      fail(status ? SERVER_FAULT : 'Network error. Please check your connection and try again.');
      return;
    }

    const payload = data as SubmitResponse;
    if (!payload?.ok) {
      const reason = (payload as { reason: string })?.reason ?? '';
      // 'already_entered' and 'already_won_this_event' need user acknowledgement
      // — swap the modal into a centered info state instead of a disappearing
      // toast. Parent is told (onSubmitted) so the chest flips to its
      // "Entered" state once the user dismisses.
      if (reason === 'already_entered') {
        setPhase('ack');
        setAckState({
          title: "You're already in!",
          body: "You've entered this raffle already. We'll message you on WhatsApp if you win — good luck!",
          emoji: '🎉',
        });
        onSubmitted();
        return;
      }
      if (reason === 'already_won_this_event') {
        setPhase('ack');
        setAckState({
          title: "You've already won this one!",
          body: "You’ve already won this raffle. Come back next week for another chance — thanks for dancing with us.",
          emoji: '🏆',
        });
        onSubmitted();
        return;
      }
      // Everything else stays as a plain error toast.
      setPhase('form');
      const { text: errText } = messageForReason(reason);
      fail(errText);
      return;
    }

    // Entry created — now send the WhatsApp confirmation and wait for the
    // verdict. onSubmitted() is deliberately NOT called yet: a failed
    // verification must leave the lever available for a corrected retry.
    setPhase('confirming');
    const sendOutcome = await sendWaConfirmation(payload.entry_id, sessionId);
    if (generation !== generationRef.current) return;

    if (sendOutcome === 'failed') {
      setPhase('form');
      setWaFailed(true);
      return;
    }
    if (sendOutcome !== 'sent') {
      // skipped / unavailable — infra dark, legacy neutral success.
      setNeutralVariant('no_claim');
      setPhase('success_neutral');
      celebrate('neutral');
      return;
    }

    const verdict = await pollWaVerifyStatus(payload.entry_id, sessionId);
    if (generation !== generationRef.current) return;

    if (verdict === 'verified') {
      setPhase('success_verified');
      celebrate('verified');
    } else if (verdict === 'failed') {
      setPhase('form');
      setWaFailed(true);
    } else {
      // timeout / skipped / unavailable — confirmation dispatched, receipt slow.
      setNeutralVariant('sent_unconfirmed');
      setPhase('success_neutral');
    }
  };

  const handleOpenChange = (v: boolean) => {
    if (phase === 'submitting') return; // entry creation in flight — hold on
    if (!v && phase === 'confirming') {
      // Closing while we wait on the webhook: optimistically count them in —
      // never trap the user in a modal. (A later failed verdict still excludes
      // the entry from draws server-side.)
      confirmEntered();
    }
    onOpenChange(v);
  };

  if (redesign) {
    const slow = phase === 'success_neutral' && neutralVariant === 'sent_unconfirmed';
    const done = phase === 'success_verified' || phase === 'success_neutral';
    const quiet = !waFailed && !formError && !phoneError;
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="rtl-d rtl-full" data-testid="raffle-entry-screen">
          <div className="hd">
            <span data-testid="raffle-eyebrow">Free raffle</span>
            {!done && phase !== 'ack' && (
              <button type="button" disabled={phase === 'submitting'} onClick={() => handleOpenChange(false)}>Cancel</button>
            )}
          </div>
          {phase === 'ack' && ackState ? (
            <div data-testid={ackState.testId}>
              <div className="blk">
                <p className="ey">Free raffle</p>
                <DialogTitle className="rtl-h1">{ackState.title}</DialogTitle>
                <DialogDescription className="lead">{ackState.body}</DialogDescription>
              </div>
              <button type="button" className="go" onClick={() => onOpenChange(false)}>Got it {ARROW}</button>
            </div>
          ) : phase === 'confirming' ? (
            <div className="in" role="status">
              <div className="spin" aria-hidden="true" />
              <DialogTitle className="rtl-h1 sm">Sending your WhatsApp confirmation&hellip;</DialogTitle>
              <DialogDescription className="lead">Usually takes a few seconds.</DialogDescription>
            </div>
          ) : done ? (
            <div data-testid="raffle-done">
              <div className="blk">
                <p className="ey">Free raffle</p>
                <DialogTitle className="rtl-h1" data-testid="raffle-done-heading">{slow ? <>Almost in</> : <>You&rsquo;re in!</>}</DialogTitle>
                <DialogDescription className="lead" data-testid="raffle-done-text">
                  {slow
                    ? <>We sent you a WhatsApp. When it arrives, you&rsquo;re in the draw. Nothing after a few minutes? Check your number and enter again.</>
                    : <>{isCourse ? 'Your number is in every draw.' : 'Your number is in the draw for every event.'} We&rsquo;ll WhatsApp you if you win.</>}
                </DialogDescription>
              </div>
              {flags.raffleRoleTap && !slow ? (
                <div className="in" data-testid="raffle-role-tap">
                  <p className="lbl" data-testid="raffle-role-title">{roleTapped && roleSaved ? `Saved: ${roleTapped}` : 'Leader, Follower or Both?'}</p>
                  <div className="roles">
                    {ROLE_CHOICES.map((c) => (
                      <button key={c} type="button" aria-pressed={roleTapped === c} onClick={() => void tapRole(c)}>{c}</button>
                    ))}
                  </div>
                  {roleError && <p className="warnl" data-testid="raffle-role-help" role="alert">Could not save that. Tap again.</p>}
                  {roleNote && <p className="tell" data-testid="raffle-role-note" role="status">{roleNote}</p>}
                </div>
              ) : (
                <div className="in"><p className="tell" data-testid="raffle-winner-headsup">{HEADSUP}</p></div>
              )}
              <button type="button" className="go" onClick={() => onOpenChange(false)}>Done {ARROW}</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              {/* Honeypot: hidden off-screen, not display:none (bots fill display:none correctly). */}
              <div aria-hidden style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }}>
                <label htmlFor="raffle-website-url">Website</label>
                <input id="raffle-website-url" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
              </div>
              <div className="in">
                <DialogTitle className="rtl-h1">Enter the raffle</DialogTitle>
                <DialogDescription className="lead" data-testid="raffle-for-line">
                  {nightName
                    ? `You picked ${nightName}. Your entry covers every other event too.`
                    : isCourse ? 'One entry puts you in every draw on the site.' : 'One entry puts you in the draw for every event.'}
                </DialogDescription>
                {isCourse && nightName && <p className="tell" data-testid="raffle-course-line">If you win and pick this course, you get class 1 free. Pick it before it starts, {nightName}.</p>}
                <label htmlFor="raffle-phone">Your mobile number</label>
                <div className={shaking ? 'rtl-phone rd-shake' : 'rtl-phone'} onAnimationEnd={() => setShaking(false)}>
                  <Suspense fallback={<div className="h-[60px]" aria-hidden="true" />}>
                    <RedesignPhoneInput
                      inputId="raffle-phone"
                      tone="raffle"
                      feedbackTestId="raffle-phone-feedback"
                      allowLegacy={false}
                      showConfirm={false}
                      placeholder="07123 456789"
                      error={phoneError}
                      renderError={false}
                      value={phoneE164}
                      onChange={(e164, valid) => { setPhoneE164(e164); setPhoneValid(valid); setPhoneError(null); setFormError(null); }}
                      disabled={phase !== 'form'}
                    />
                  </Suspense>
                </div>
                {phoneError ? <p id="raffle-phone-error" role="alert" className="warnl" data-testid="raffle-phone-error">{phoneError}</p> : null}
                {waFailed && <p role="alert" className="warnl" data-testid="raffle-wa-failed">We cannot reach this number on WhatsApp. Check it, or use another number.</p>}
                {formError && <p role="alert" className="warnl" data-testid="raffle-form-error">{formError}</p>}
                {unreachable && quiet && <p role="alert" className="warnl" data-testid="raffle-unreachable-form">{UNREACHABLE} Try another number.</p>}
                {!flags.raffleV2 && (
                  <>
                    <label className="chk">
                      <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={phase !== 'form'} required />
                      <span>I agree my phone number will be stored for raffle entry.</span>
                    </label>
                    <label className="chk">
                      <input type="checkbox" data-testid="raffle-future-prizes-opt-in" checked={futurePrizesOptIn} onChange={(e) => setFuturePrizesOptIn(e.target.checked)} disabled={phase !== 'form'} />
                      <span>Message me on WhatsApp about future prizes and events.</span>
                    </label>
                  </>
                )}
                <p className="tell" data-testid="raffle-winner-headsup">{HEADSUP}</p>
              </div>
              <button type="submit" className="go" disabled={!canSubmit}>
                <span>{phase === 'submitting' ? <>Entering&hellip;</> : waFailed ? 'Enter' : 'Enter the raffle'}</span>{ARROW}
              </button>
              <div className="in">
                <p className="fine" data-testid="raffle-note">Free &middot; one phone number covers every {isCourse ? 'draw' : 'event'}</p>
                <p className="fine" style={{ marginTop: 8 }}>
                  By entering you agree we store your number for the raffle.{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer">Privacy policy</a>
                </p>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={redesign ? 'rd-sheet mx-auto max-w-[430px] p-0' : 'mx-auto max-w-[430px] p-0 border-[rgba(197,148,10,0.3)] bg-[#1A2E2A] text-[#D8CCB0]'}>
        {redesignDone ? null : (
        <DialogHeader className="px-4 pt-4">
          {redesign ? (
            <>
              <p className="rd-sheet__eyebrow" data-testid="raffle-eyebrow">Free raffle</p>
              <DialogTitle className="text-[#F5D563]">Enter the raffle</DialogTitle>
              <DialogDescription className="text-[#A59474]" data-testid="raffle-for-line">
                {nightName
                  ? `You picked ${nightName}. Your entry covers every other night too.`
                  : 'One entry puts you in the draw for every night.'}
              </DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle className="flex items-center gap-2 text-[#F5D563]">
                <Sparkles className="w-4 h-4" aria-hidden />
                Enter the raffle
              </DialogTitle>
              <DialogDescription className="text-[#A59474]">
                {flags.raffleV2
                  ? 'Enter your phone number. If you win, we contact you on WhatsApp.'
                  : 'One entry per person. The winner is messaged on WhatsApp after the draw.'}
              </DialogDescription>
            </>
          )}
        </DialogHeader>
        )}

        {phase === 'ack' && ackState ? (
          <div data-testid={ackState.testId} className="px-5 pb-5 pt-4 text-center space-y-3">
            <div className="text-4xl" aria-hidden>{ackState.emoji}</div>
            <div className="text-lg font-semibold text-[#F5D563]">{ackState.title}</div>
            <div className="text-sm text-[#D8CCB0] leading-relaxed max-w-sm mx-auto">{ackState.body}</div>
            <div className="pt-2">
              <Button
                type="button"
                onClick={() => onOpenChange(false)}
                className="bg-[#B38A4E] hover:bg-[#c99a54] text-[#1A2E2A] font-semibold min-w-[120px]"
              >
                Got it
              </Button>
            </div>
          </div>
        ) : phase === 'confirming' ? (
          <div className="px-4 pb-6 pt-3 text-center space-y-2">
            <WhatsAppIcon className="w-8 h-8 mx-auto text-[#25D366] motion-safe:animate-pulse" />
            <div className="text-base font-semibold text-[#F5D563]">Sending your WhatsApp confirmation…</div>
            <div className="text-xs text-[#A59474]">Usually takes a few seconds.</div>
          </div>
        ) : redesignDone ? (
          <div className="rd-sheet__done px-4 pb-5 pt-2 text-center" data-testid="raffle-done">
            <div className="rd-sheet__tick" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="46" height="46"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <DialogTitle className="rd-sheet__done-h" data-testid="raffle-done-heading">You&rsquo;re in!</DialogTitle>
            <DialogDescription className="rd-sheet__done-p" data-testid="raffle-done-text">Your number is in the draw for every night. We’ll WhatsApp you if you win.</DialogDescription>
            {flags.raffleRoleTap && (
              <div data-testid="raffle-role-tap" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #32271A', textAlign: 'left' }}>
                <p style={{ fontSize: 16, fontWeight: 700, margin: 0, color: '#FBF4EA' }} data-testid="raffle-role-title">
                  {roleTapped && roleSaved ? (
                    <>
                      Saved: {roleTapped}{' '}
                      <span style={{ fontSize: 11, color: '#7BD88F', textTransform: 'uppercase', letterSpacing: '.08em', fontWeight: 700 }}>Done</span>
                    </>
                  ) : 'Leader, Follower or Both?'}
                </p>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  {ROLE_CHOICES.map((c) => {
                    const on = roleTapped === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={on}
                        onClick={() => void tapRole(c)}
                        style={{
                          flex: 1, minHeight: 48, borderRadius: 10, fontSize: 16, fontWeight: 700,
                          border: `1px solid ${on ? '#FFA600' : '#32271A'}`,
                          background: on ? '#2a1c05' : '#130E09',
                          color: on ? '#FFD58A' : '#FBF4EA',
                        }}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
                {roleError && (
                  <p style={{ fontSize: 12, color: '#F28B82', marginTop: 10, marginBottom: 0 }} data-testid="raffle-role-help" role="alert">
                    Could not save that. Tap again.
                  </p>
                )}
              </div>
            )}
            {!flags.raffleRoleTap && (
              <p className="text-center text-[12px] leading-snug text-[#A59474] mt-1" data-testid="raffle-winner-headsup">Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!</p>
            )}
            <Button type="button" onClick={() => onOpenChange(false)} className="rd-sheet-go w-full">Done</Button>
          </div>
        ) : phase === 'success_verified' ? (
          <div className="px-4 pb-5 pt-2 text-center">
            <div className="text-2xl mb-1" aria-hidden>🎉</div>
            <div className="text-base font-semibold text-[#F5D563]">You're in — check WhatsApp!</div>
            <div className="text-xs text-[#A59474] mt-1">
              We've sent your entry confirmation. Winners are messaged on WhatsApp after the draw.
            </div>
              <div className="text-center text-[12px] leading-snug text-[#A59474] mt-1" data-testid="raffle-winner-headsup">Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!</div>
          </div>
        ) : phase === 'success_neutral' ? (
          <div className="px-4 pb-5 pt-2 text-center">
            <div className="text-2xl mb-1" aria-hidden>🎉</div>
            <div className="text-base font-semibold text-[#F5D563]">{neutralVariant === 'sent_unconfirmed' ? 'Almost in' : flags.raffleV2 ? "You're in!" : "You're in! Good luck"}</div>
            <div className="text-xs text-[#A59474] mt-1">
              {neutralVariant === 'sent_unconfirmed'
                ? "We sent you a WhatsApp. When it arrives, you're in the draw. Nothing after a few minutes? Check your number and enter again."
                : flags.raffleV2
                  ? "We'll message you on WhatsApp if you win. Good luck!"
                  : 'Winners are messaged on WhatsApp after the draw.'}
            </div>
              <div className="text-center text-[12px] leading-snug text-[#A59474] mt-1" data-testid="raffle-winner-headsup">Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!</div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="min-w-0 px-4 pb-4 pt-2 space-y-3 [&_input]:min-w-0">
            {/* Honeypot — CSS-hidden off-screen, not display:none (bots fill display:none correctly). */}
            <div
              aria-hidden
              style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }}
            >
              <label htmlFor="raffle-website-url">Website</label>
              <input
                id="raffle-website-url"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {waFailed && (
              <div
                data-testid="raffle-wa-failed"
                className="rounded-md border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-[12px] leading-snug text-rose-200"
              >
                We cannot reach this number on WhatsApp. Check it, or use another number.
              </div>
            )}

            {!flags.raffleV2 && (
            <div className="flex items-start gap-2 rounded-md border border-[rgba(197,148,10,0.3)] bg-black/25 px-3 py-2">
              <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />
              <div className="text-[11px] leading-snug text-[#D8CCB0]">
                <span className="font-semibold text-[#F5D563]">Winners are contacted on WhatsApp only.</span>{' '}
                Make sure this number has WhatsApp.
              </div>
            </div>
            )}

            <div>
              {redesign ? (
                <>
                  <label htmlFor="raffle-phone" className="rd-sheet__label">Your mobile number</label>
                  <div className={shaking ? 'rd-shake' : undefined} onAnimationEnd={() => setShaking(false)}>
                    <Suspense fallback={<div className="h-[44px]" aria-hidden="true" />}>
                      <RedesignPhoneInput
                        inputId="raffle-phone"
                        tone="raffle"
                        feedbackTestId="raffle-phone-feedback"
                        allowLegacy={false}
                        showConfirm={false}
                        placeholder="07123 456789"
                        error={phoneError}
                        renderError={false}
                        value={phoneE164}
                        onChange={(e164, valid) => { setPhoneE164(e164); setPhoneValid(valid); setPhoneError(null); }}
                        disabled={phase !== 'form'}
                      />
                    </Suspense>
                  </div>
                  {phoneError ? <p id="raffle-phone-error" role="alert" className="rd-sheet__err" data-testid="raffle-phone-error">{phoneError}</p> : null}
                </>
              ) : (
                <>
                  <label htmlFor="raffle-phone" className="block text-xs mb-1 text-[#D8CCB0]">
                    {flags.raffleV2 ? 'Phone number' : 'Phone'} <span className="text-rose-400">*</span>
                    <span className="text-[#A59474] ml-1">{flags.raffleV2 ? '(needs WhatsApp)' : '(must have WhatsApp)'}</span>
                  </label>
                  <Suspense fallback={<div className="h-[44px]" aria-hidden="true" />}>
                    <RafflePhoneInput
                      inputId="raffle-phone"
                      value={phoneE164}
                      onChange={(e164, valid) => { setPhoneE164(e164); setPhoneValid(valid); }}
                      disabled={phase !== 'form'}
                    />
                  </Suspense>
                </>
              )}
            </div>

            {flags.raffleV2 ? (
              <div className="space-y-2 pt-1">
                <p className="text-left text-[12px] leading-snug text-[#A59474]" data-testid="raffle-winner-headsup">Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!</p>
                <Button
                  type="submit"
                  disabled={!canSubmit}
                  className={redesign ? 'rd-sheet-go w-full disabled:opacity-50 disabled:cursor-not-allowed' : 'w-full bg-[#B38A4E] hover:bg-[#c99a54] text-[#1A2E2A] font-semibold disabled:opacity-50 disabled:cursor-not-allowed'}
                >
                  {phase === 'submitting' ? 'Entering…' : waFailed ? 'Enter' : redesign ? 'Enter the raffle' : 'Enter raffle'}
                </Button>
                {redesign ? <p className="rd-sheet__note" data-testid="raffle-note">Free &middot; one phone number covers every night</p> : null}
                <p className="text-center text-[11px] leading-snug text-[#A59474]">
                  By entering you agree we store your number for the raffle.{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer" className="underline text-[#F5D563] hover:text-[#ffd700]">Privacy policy</a>
                </p>
                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onOpenChange(false)}
                    disabled={phase !== 'form'}
                    className={redesign ? 'rd-sheet-cancel' : 'text-[#A59474] hover:text-[#D8CCB0]'}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
            <label className="flex items-start gap-2 text-[11px] leading-snug text-[#D8CCB0] select-none cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                disabled={phase !== 'form'}
                className="mt-0.5 accent-[#B38A4E]"
                required
              />
              <span>
                I agree my phone number will be stored for raffle entry.{' '}
                <a href="/privacy" target="_blank" rel="noreferrer" className="underline text-[#F5D563] hover:text-[#ffd700]">See privacy policy</a>.
              </span>
            </label>

            <label className="flex items-start gap-2 text-[11px] leading-snug text-[#D8CCB0] select-none cursor-pointer">
              <input
                type="checkbox"
                data-testid="raffle-future-prizes-opt-in"
                checked={futurePrizesOptIn}
                onChange={(e) => setFuturePrizesOptIn(e.target.checked)}
                disabled={phase !== 'form'}
                className="mt-0.5 accent-[#B38A4E]"
              />
              <span>Message me on WhatsApp about future prizes and events.</span>
            </label>

            <p className="text-left text-[12px] leading-snug text-[#A59474]" data-testid="raffle-winner-headsup">Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!</p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={phase !== 'form'}
                className="text-[#A59474] hover:text-[#D8CCB0]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!canSubmit}
                className="bg-[#B38A4E] hover:bg-[#c99a54] text-[#1A2E2A] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {phase === 'submitting' ? 'Entering…' : waFailed ? 'Enter' : 'Enter raffle'}
              </Button>
            </div>
              </>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
