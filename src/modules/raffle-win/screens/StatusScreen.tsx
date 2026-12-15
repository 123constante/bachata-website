// Winner journey W4a: status screens (none, error, other, cancel, ended). Controlled, unrouted.
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { ACCOUNT_CONTACT_EMAIL } from '@/lib/accountDeletionCopy';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { daysLeftLabel, winExpiryOn } from '../model';

type StatusKind = 'none' | 'error' | 'other' | 'cancel' | 'ended';

/** Days-left pill (mockup raffle-reminders 2026-12-11): orange at 3 days or fewer. */
export function DaysLeftPill({ text, warn }: { text: string; warn: boolean }) {
  return (
    <p
      className={`self-center rounded-full px-[14px] py-[6px] text-[14px] font-bold ${warn ? 'bg-[#4a2a12] text-[#ffc27a]' : 'bg-[#2a2033] text-[#f7ecd9]'}`}
      data-testid="win-days-left"
      data-tone={warn ? 'warn' : 'normal'}
    >
      {text}
    </p>
  );
}

// One honest dead end (raffleWinFixes): the server sends the same link_not_found for a
// broken, used and cancelled link, so the page cannot tell them apart.
const DEAD_COPY = {
  icon: '?',
  h: <>This link can&rsquo;t be used</>,
  p: 'It may be incomplete, already used or cancelled. If you locked a night, your QR is in your dashboard.',
};

const COPY: Record<StatusKind, { icon: string; h: ReactNode; p: string }> = {
  none: { icon: '☾', h: 'No nights open right now', p: 'Check back soon. Your prize is kept.' },
  error: { icon: '⚠', h: 'Something went wrong', p: 'Check your connection and try again.' },
  other: { icon: '🔒', h: 'Already claimed', p: 'This prize was claimed by a different account. Message the organiser if that was not you.' },
  cancel: { icon: '⊘', h: 'This link is no longer valid', p: 'The organiser cancelled this prize. Message them if you think this is a mistake.' },
  // Switch VITE_ENABLE_RAFFLE_WIN_EXPIRY only: the win's 60 days ran out (claim/lock reason link_expired).
  ended: { icon: '\u263E', h: 'This win has ended', p: 'Your free place ran out. You are not in trouble, and you are still in the draw. We will message you if you win again.' },
};

type Props = {
  kind: StatusKind;
  /** error only: the failure came from the lock call, so Retry may bring up a QR */
  afterLock?: boolean;
  /** none: Check again (re-fetch). error: Retry. */
  onAction?: () => void;
  /** none only, switch on: days left on the win (null/absent = no pill). */
  daysLeft?: number | null;
};

const primary = 'flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white';
const quiet = 'flex h-[44px] w-full items-center justify-center text-[15px] font-semibold text-[#f7ecd9]/70 underline underline-offset-4';
// raffleWinFixes2 (mockup, 390x844): inline styles beat any inherited or global rule on the links.
const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
const QUIET_FX = 'flex h-[44px] w-full items-center justify-center';
const quietStyle: CSSProperties = { fontSize: 16, fontWeight: 600, color: '#f7ecd9', textDecoration: 'underline' };
const waStyle: CSSProperties = { fontSize: 17, fontWeight: 800, color: '#0b2e17', backgroundColor: '#25d366', borderRadius: 18 };

export default function StatusScreen({ kind, afterLock, onAction, daysLeft }: Props) {
  const fix = flags.raffleWinFixes;
  const fx = flags.raffleWinFixes2;
  useEffect(() => { if (fx) loadGigPosterFonts(); }, [fx]);
  const qc = fx ? QUIET_FX : quiet;
  const qs = fx ? quietStyle : undefined;
  const us = (t: string) => (fx ? t.replace('Message the organiser', 'Message us').replace('Message them if you think', 'Message us if you think') : t);
  const dead = fix && kind === 'cancel';
  const base = dead ? DEAD_COPY : COPY[kind];
  const c = fx && !dead ? { ...base, p: us(base.p) } : base;
  const bad = kind !== 'none' && kind !== 'ended' && !dead;
  const pill = kind === 'none' && typeof daysLeft === 'number' && winExpiryOn() ? (daysLeft === 0 ? { text: 'Last day', warn: true } : daysLeftLabel(daysLeft)) : null;
  return (
    <main className={`flex ${fx ? 'min-h-[calc(100svh-106px-env(safe-area-inset-bottom))] md:min-h-[calc(100svh-var(--app-header-h,60px)-env(safe-area-inset-bottom))]' : 'min-h-[100dvh]'} flex-col bg-[#150a1c] px-5 py-6 text-center text-[#f7ecd9]`} data-testid={`win-status-${kind}`} style={fx ? { fontFamily: FONT } : undefined}>
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5">
        <div aria-hidden="true" className={`flex h-[104px] w-[104px] items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-[48px] ${bad ? 'text-[#ff5470]' : 'text-[#f5b942]'}`}>{c.icon}</div>
        <h1 className="text-[34px] leading-[1.02] font-extrabold" style={fx ? { fontSize: 34, fontWeight: 800, letterSpacing: 'normal', lineHeight: 1.05 } : undefined}>{c.h}</h1>
        {pill ? <DaysLeftPill {...pill} /> : null}
        <p className="max-w-[300px] text-[16px] text-[#f7ecd9]/70" style={fx ? { fontSize: 16, fontWeight: 400, lineHeight: 1.4 } : undefined}>{c.p}</p>
        {kind === 'error' && afterLock ? <p className="text-[13.5px] text-[#f7ecd9]/70">If your night did lock, Retry brings up your QR.</p> : null}
      </div>
      {kind === 'none' ? <button type="button" className={primary} onClick={onAction}>Check again</button> : null}
      {kind === 'error' ? <button type="button" className={primary} onClick={onAction}>Retry</button> : null}
      {kind === 'ended' ? (
        <>
          <Link to="/raffles" className={primary} data-testid="win-ended-open-nights">See open nights</Link>
          <a
            href={dancerMessageUsUrl('Hi! My raffle prize link says the win has ended.')}
            target="_blank"
            rel="noopener noreferrer"
            className={qc}
            style={qs}
            data-testid="win-ended-message"
          >
            {us('Message the organiser')}
          </a>
        </>
      ) : null}
      {dead ? <Link to="/app/home" className={`${primary} mb-2`} data-testid="win-go-dashboard">Go to my dashboard</Link> : null}
      {fix && (kind === 'other' || kind === 'cancel') ? (
        <a
          href={dancerMessageUsUrl('Hi! I need help with my raffle prize link.')}
          target="_blank"
          rel="noopener noreferrer"
          className={`${primary} mb-2 !bg-[#25d366] !text-[#0b2e17]`}
          style={fx ? waStyle : undefined}
          data-testid="win-message-whatsapp"
        >
          Message us on WhatsApp
        </a>
      ) : null}
      {!fix && (kind === 'other' || kind === 'cancel') && flags.raffleWinPolish ? (
        <a
          href={`mailto:${ACCOUNT_CONTACT_EMAIL}?subject=${encodeURIComponent('My raffle prize')}`}
          className={`${primary} mb-2`}
          data-testid="win-message-organiser"
        >
          {us('Message the organiser')}
        </a>
      ) : null}
      {(kind === 'other' || kind === 'cancel') && !dead ? <Link to="/" className={qc} style={qs}>See what is on</Link> : null}
    </main>
  );
}
