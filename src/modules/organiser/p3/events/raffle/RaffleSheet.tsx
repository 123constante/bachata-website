import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Sheet } from '../../screens/Sheet';
import type { Night } from '../eventsModel';
import { flags } from '@/lib/featureFlags';
import { raffleNightsQueryKey, setRaffleAudience, setRaffleLock, setRaffleNight, setRaffleNightRole, setRaffleNightWinners, type ChoiceResult } from './raffleApi';
import { FINAL_REFUSALS, TRACK, confirmOf, courseStop, drawnLine, gate, refusedLine, stepOf, story, type RaffleNight, type RaffleRead } from './raffleModel';
import { dayFull } from '../../r4/R4RaffleV2';
import { MessageUs, NOT_SAVED, Track, rowFor, useRaffleNights } from './RaffleParts';
import { useBoxSave } from './RaffleBox';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { AdminRaffleLock, RaffleLockedNote } from '../../v2/GapSheets';
import '../../r4/raffleTimeline.css';

const TAP = { minHeight: 44, minWidth: 44 } as const;

type Phase = { kind: 'view' } | { kind: 'confirm'; action: 'open' | 'close' } | { kind: 'busy' } | { kind: 'failed'; action: 'open' | 'close'; text: string; again: boolean } | { kind: 'message' };

/**
 * The Raffle sheet of one night (Option B): the 4-step track, the status story, the facts, and the ONE button.
 * direct: opened from the Raffle screen's own button, so it starts at the question and closes when answered.
 */
export function RaffleSheet({ night, onClose, direct = false, oneOff }: { night: Night; onClose: () => void; direct?: boolean; /** Happens once (the editor knows the format); absent = told by its dates. */ oneOff?: boolean }) {
  const q = useRaffleNights(night.seriesId);
  // The date is always written in full ("Friday 18 December"), never a short day or month.
  const title = `Raffle, ${night.date ? dayFull(night.date) : night.dayLabel}`;
  if (q.isPending) return <Sheet title={title} onClose={onClose}><p className="p3-note" data-testid="raffle-sheet-loading">Loading the raffle&hellip;</p></Sheet>;
  if (q.isError || q.data.kind === 'refused') {
    return (
      <Sheet title={title} onClose={onClose}>
        <p className="p3-note" role="alert" data-testid="raffle-sheet-error">{q.isError ? 'We couldn\u2019t load the raffle. Nothing was changed, and every raffle stays as it was.' : 'Raffles are managed by this page\u2019s team. Ask an owner.'}</p>
        {q.isError && <button type="button" className="p3-btn p3-btn-line" style={TAP} onClick={() => void q.refetch()} data-testid="raffle-sheet-retry">Try again</button>}
      </Sheet>
    );
  }
  const n = rowFor(q.data.read, night);
  const stop = q.isCourse && q.all ? courseStop(q.all, n, q.free) : null;
  if (stop) return <Sheet title={title} onClose={onClose}><p className="p3-note" data-testid="raffle-sheet-course">{stop}</p></Sheet>;
  if (!n) return <Sheet title={title} onClose={onClose}><p className="p3-note" data-testid="raffle-sheet-none">This event has no raffle information yet. Nothing has changed.</p></Sheet>;
  return <RaffleBody night={night} n={n} read={q.data.read} title={title} onClose={onClose} direct={direct} isCourse={q.isCourse} once={oneOff ?? (q.data.read.nights.length <= 1 && !night.moreDates)} />;
}

/** Under the choices: an admin's lock (a one-off only; a repeating event has it in its raffle box), and what a locked organiser reads. */
function LockPart({ night, read, once, isAdmin }: { night: Night; read: RaffleRead; once: boolean; isAdmin: boolean }) {
  const { busy, error, save } = useBoxSave(night.seriesId);
  if (!isAdmin) return read.adminLocked ? <RaffleLockedNote /> : null;
  if (!once) return null;
  return <AdminRaffleLock locked={read.adminLocked} busy={busy} failed={error === NOT_SAVED || (error ?? false)} onToggle={() => void save(() => setRaffleLock(night.seriesId, !read.adminLocked))} />;
}

function RaffleBody({ night, n, read, title, onClose, direct, isCourse, once }: { once: boolean; night: Night; n: RaffleNight; read: RaffleRead; title: string; onClose: () => void; direct: boolean; isCourse: boolean }) {
  const qc = useQueryClient();
  const g = gate(n, read);
  // The question first, when the Raffle screen's button opened this and the move is allowed.
  const asked = direct && flags.organiserLookNight && g.enabled && (g.action === 'open' || g.action === 'close') ? g.action : null;
  const [phase, setPhase] = useState<Phase>(asked ? { kind: 'confirm', action: asked } : { kind: 'view' });
  const { isAdmin } = useIsAdmin();
  const told = story(n, isCourse);
  // Locked by us: an organiser cannot close it, so the line that says they can goes.
  const s = read.adminLocked && !isAdmin ? { ...told, more: told.more?.filter((t) => !t.startsWith('You can close it')) } : told;
  const lock = <LockPart night={night} read={read} once={once && !isCourse} isAdmin={isAdmin} />;

  const refresh = () => qc.invalidateQueries({ queryKey: raffleNightsQueryKey(night.seriesId) });
  // Only ever reached from the confirmation sheet's own button: opening or closing a raffle is a hard stop.
  const send = async (action: 'open' | 'close') => {
    setPhase({ kind: 'busy' });
    try {
      const r = await setRaffleNight(n.occurrenceId, action === 'open');
      if (r.kind === 'ok') { await refresh(); if (asked) onClose(); else setPhase({ kind: 'view' }); return; }
      void refresh();
      setPhase({ kind: 'failed', action, text: refusedLine(r.reason), again: !FINAL_REFUSALS.has(r.reason) });
    } catch {
      setPhase({ kind: 'failed', action, text: 'Nothing changed. We could not reach the server, so the event is as it was.', again: true });
    }
  };

  if (phase.kind === 'confirm' || phase.kind === 'busy') {
    const action = phase.kind === 'confirm' ? phase.action : g.action === 'close' ? 'close' : 'open';
    const c = confirmOf(action, n, isCourse);
    const busy = phase.kind === 'busy';
    if (flags.organiserLookNight) {
      const keep = () => (asked ? onClose() : setPhase({ kind: 'view' }));
      return (
        <div className="rtl-ask">
          <div className="scrim" onClick={busy ? undefined : keep} />
          <div className="rtl-sheet" role="dialog" aria-modal="true" aria-label={c.title} data-testid="raffle-confirm">
            <div className="rtl-o inner">
              <div className="grab" />
              <h3>{c.title}</h3>
              {c.body.map((t) => <p key={t}>{t}</p>)}
              <div className="btns">
                <button type="button" className="quiet" disabled={busy} onClick={keep} data-testid="raffle-confirm-keep">{c.keep}</button>
                <button type="button" className={c.danger ? 'go danger' : 'go'} disabled={busy} onClick={() => void send(action)} data-testid="raffle-confirm-go">{busy ? <>Working&hellip;</> : c.go}</button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return (
      <Sheet title={c.title} onClose={onClose} locked={busy}>
        <div className="p3-stack-s" data-testid="raffle-confirm">
          {c.body.map((t) => <p key={t} className="p3-note">{t}</p>)}
          <button type="button" className={`p3-btn ${c.danger ? 'p3-btn-danger' : ''}`} style={TAP} disabled={busy} onClick={() => void send(action)} data-testid="raffle-confirm-go">{busy ? <>Working&hellip;</> : c.go}</button>
          <button type="button" className="p3-btn p3-btn-line" style={TAP} disabled={busy} onClick={() => setPhase({ kind: 'view' })} data-testid="raffle-confirm-keep">{c.keep}</button>
        </div>
      </Sheet>
    );
  }

  if (asked && phase.kind === 'failed') {
    return (
      <div className="rtl-ask">
        <div className="scrim" onClick={onClose} />
        <div className="rtl-sheet" role="dialog" aria-modal="true" aria-label={confirmOf(phase.action, n, isCourse).title} data-testid="raffle-confirm">
          <div className="rtl-o inner">
            <div className="grab" />
            <h3>{confirmOf(phase.action, n, isCourse).title}</h3>
            <p className="erm" role="alert" data-testid="raffle-failed">{phase.text}</p>
            <div className="btns">
              <button type="button" className="quiet" onClick={onClose}>Close</button>
              {phase.again && <button type="button" className="go" onClick={() => void send(phase.action)}>Try again</button>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const viewOnlyBody = !read.canEdit || (read.role !== null && read.role !== 'owner' && read.role !== 'admin');
  if (flags.organiserMatchSelling && (n.chip === 'open' || n.chip === 'locked' || (n.chip === 'closed' && read.adminLocked))) {
    const button = g.action === 'message' ? (phase.kind !== 'message'
      ? <button type="button" className="p3-btn" style={mainBtn(viewOnlyBody)} disabled={viewOnlyBody} onClick={() => setPhase({ kind: 'message' })} data-testid="raffle-button" data-action="message">{g.label}</button>
      : <MessageUs topic={`Cancel the raffle on ${night.dayLabel}`} />)
      : n.chip === 'closed' ? null : (
        <button type="button" className="p3-btn" style={mainBtn(!g.enabled || viewOnlyBody)} disabled={!g.enabled || viewOnlyBody} onClick={() => setPhase({ kind: 'confirm', action: 'close' })} data-testid="raffle-button" data-action={g.action}>
          {phase.kind === 'failed' && phase.again ? 'Try again' : g.label}
        </button>);
    return (
      <Sheet title={title} onClose={onClose} className="p3-sheet-match">
        <MatchControls isCourse={isCourse} night={night} n={n} read={read} s={s} failed={phase.kind === 'failed' ? phase.text : null} button={button} gateWhy={g.why} />
        {lock}
      </Sheet>
    );
  }

  const step = stepOf(n);
  const close = n.winner ? drawnLine(n.winner.drawnAt) : null;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="p3-stack-s" data-testid="raffle-sheet" data-chip={n.chip}>
        {step >= 0 && <Track step={step} />}
        <div className="p3-card p3-inset" data-testid="raffle-story">
          <strong className="p3-row-t">{s.title}</strong>
          <p className="p3-note">{s.body}</p>
          {s.more?.map((t) => <p key={t} className="p3-note">{t}</p>)}
        </div>
        {n.chip === 'drawn' && (
          <dl className="p3-card p3-inset" data-testid="raffle-facts" style={{ margin: 0 }}>
            <div><dt className="p3-row-s">Winner</dt><dd className="p3-row-t" style={{ margin: 0, overflowWrap: 'anywhere' }} data-testid="raffle-fact-winner">{n.winner?.firstName ?? 'Name not shown'}</dd></div>
            <div><dt className="p3-row-s">Drawn</dt><dd className="p3-row-t" style={{ margin: 0 }} data-testid="raffle-fact-drawn">{close ?? 'Time not recorded'}</dd></div>
          </dl>
        )}
        {!read.canEdit && read.viewOnlyReason && <p className="p3-note p3-card p3-inset" data-testid="raffle-viewonly">View only: {read.viewOnlyReason}.</p>}
        {phase.kind === 'failed' && (
          <p className="p3-error" role="alert" data-testid="raffle-failed">{phase.text}</p>
        )}
        {g.action === 'message' && phase.kind !== 'message'
          ? <button type="button" className="p3-btn" style={TAP} onClick={() => setPhase({ kind: 'message' })} data-testid="raffle-button" data-action="message">{g.label}</button>
          : g.action === 'message'
            ? <MessageUs topic={`Cancel the raffle on ${night.dayLabel}`} />
            : (n.chip === 'open' || n.chip === 'closed') && (
              <>
                <button type="button" className="p3-btn" style={TAP} disabled={!g.enabled} aria-describedby={g.why ? 'raffle-why' : undefined}
                  onClick={() => setPhase({ kind: 'confirm', action: g.action === 'close' ? 'close' : 'open' })} data-testid="raffle-button" data-action={g.action}>
                  {phase.kind === 'failed' && phase.again ? 'Try again' : g.label}
                </button>
                {g.why && <p className="p3-note" id="raffle-why" data-testid="raffle-why">{g.why}</p>}
              </>
            )}
        {g.action === 'none' && g.why && n.chip !== 'drawn' && n.chip !== 'past' && <p className="p3-note" data-testid="raffle-why">{g.why}</p>}
      </div>
      {lock}
    </Sheet>
  );
}

// Spec light values as fallbacks; the p3 theme variables win so the dark sheet stays readable.
// Spec ink is the literal brown: the page's --fg is near-black rgb(3, 3, 3) in the real app.
const INK = 'rgb(29, 10, 3)';
const MUTE = 'var(--m-mut, rgb(107, 95, 87))';
const LINE = 'var(--m-line, rgb(232, 226, 220))';
const lab = { display: 'block', fontSize: 12, lineHeight: '16.2px', color: MUTE } as const;
const mainBtn = (off: boolean) => ({ width: '100%', minHeight: 52, borderRadius: 14, background: INK, color: 'var(--sheet, #fff)', fontSize: 15, fontWeight: 700, border: 0, opacity: off ? 0.4 : 1 }) as const;
const chipStyle = (on: boolean, off: boolean) => ({
  height: 40, padding: '0 13px', borderRadius: 99, fontSize: 14, fontWeight: 600, lineHeight: '19px',
  border: `1px solid ${on ? INK : LINE}`, background: on ? INK : 'transparent', color: on ? 'var(--sheet, #fff)' : INK, opacity: off ? 0.4 : 1,
}) as const;

/** Flag-on step row: 3 columns, a 5px top border that is ink up to and including the current step. */
function MatchSteps({ step }: { step: number }) {
  return (
    <ol style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, listStyle: 'none', padding: 0, margin: 0 }} aria-label="Where the raffle is" data-testid="raffle-track" data-step={step}>
      {TRACK.map((w, i) => (
        <li key={w} aria-current={i === step ? 'step' : undefined} data-testid="raffle-step" data-state={i < step ? 'done' : i === step ? 'now' : 'next'}
          style={{ textAlign: 'center', borderTop: `5px solid ${i <= step ? INK : LINE}`, paddingTop: 5, fontSize: 12, lineHeight: '16.2px', fontWeight: 700, color: i <= step ? INK : MUTE }}>{w}</li>
      ))}
    </ol>
  );
}
const stepBtn = (off: boolean) => ({ minHeight: 48, borderRadius: 14, border: `1px solid ${LINE}`, background: 'transparent', color: INK, fontSize: 28, fontWeight: 600, opacity: off ? 0.4 : 1 }) as const;

type Pend = { role?: 'leader' | 'follower' | null; aud?: 'new_only' | 'anyone'; winners?: number };

/** The flag-on raffle pop-up (organiserMatchSelling): what is true now, steps, and the three choices. */
function MatchControls({ isCourse, night, n, read, s, failed, button, gateWhy }: { isCourse: boolean; night: Night; n: RaffleNight; read: RaffleRead; s: ReturnType<typeof story>; failed: string | null; button: React.ReactNode; gateWhy: string | null }) {
  const qc = useQueryClient();
  const [pend, setPend] = useState<Pend>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const offByUs = read.adminLocked;
  const ownerOnly = read.role !== null && read.role !== 'owner' && read.role !== 'admin';
  const viewOnly = !read.canEdit || ownerOnly;
  // A pick does not freeze the choices: prod refuses only raffle_locked / night_past, and a refusal shows one line.
  const frozen = false;
  const canChoose = !viewOnly && !offByUs && !frozen && !busy;
  const step = stepOf(n);
  const oneOff = isCourse || (read.nights.length <= 1 && night.moreDates === 0);
  const saved = n.winnerRole === 'absent' ? undefined : n.winnerRole;
  const role = pend.role !== undefined ? pend.role : saved;
  const aud = pend.aud ?? read.audience;
  const winners = pend.winners ?? n.winnersCount ?? 1;
  const refresh = () => qc.invalidateQueries({ queryKey: raffleNightsQueryKey(night.seriesId) });
  const run = async (set: Pend, call: () => Promise<ChoiceResult>) => {
    if (!canChoose) return;
    setBusy(true); setErr(null); setPend(set);
    try {
      const r = await call();
      if ('reason' in r) { setErr(refusedLine(r.reason)); void refresh(); }
      else await refresh();
    } catch {
      setErr('Nothing changed. We could not reach the server, so it is as it was.');
    } finally { setPend({}); setBusy(false); }
  };
  const pickRole = (v: 'leader' | 'follower' | null) => { if (v !== role) void run({ role: v }, () => setRaffleNightRole(n.occurrenceId, v)); };
  const pickAud = (v: 'new_only' | 'anyone') => { if (v !== aud && !read.audienceAdminSet) void run({ aud: v }, async () => { const r = await setRaffleAudience(night.seriesId, v); return r.ok ? { ok: true } : { ok: false, reason: r.reason ?? 'unknown' }; }); };
  const pickWinners = (v: number) => { if (v >= 1 && v <= 10 && v !== winners) void run({ winners: v }, () => setRaffleNightWinners(n.occurrenceId, v)); };
  const chips = (items: ReadonlyArray<readonly [string, boolean, () => void]>, off: boolean, id: string) => (
    <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }} role="group" data-testid={id}>
      {items.map(([t, on, go]) => <button key={t} type="button" aria-pressed={on} disabled={off} style={chipStyle(on, off)} onClick={go}>{t}</button>)}
    </div>
  );

  if (offByUs && n.chip === 'closed') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="raffle-sheet" data-chip={n.chip}>
        <button type="button" role="switch" aria-checked={false} disabled style={{ minHeight: 48, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 15, fontWeight: 600, opacity: 0.4 }} data-testid="raffle-off-switch">
          Raffle: Off<i style={{ width: 48, height: 28, borderRadius: 99, background: 'rgb(139, 129, 122)', display: 'block' }} />
        </button>
        <p className="p3-note" data-testid="raffle-off-why" style={{ fontSize: 13, color: MUTE }}>Switched off by Bachata Calendar. Message us to change this.</p>
      </div>
    );
  }
  const greyed = !canChoose;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="raffle-sheet" data-chip={n.chip}>
      <div style={{ padding: '8px 0 0', color: INK }} data-testid="raffle-hero">
        <b style={{ display: 'block', fontSize: 28, lineHeight: 1.15, fontWeight: 800 }}>{s.title}</b>
        {[s.body, ...(s.more ?? [])].map((t) => <p key={t} style={{ fontSize: 15, lineHeight: 1.35, margin: '6px 0 0' }}>{t}</p>)}
      </div>
      {step >= 0 && <MatchSteps step={step} />}
      {saved !== undefined && (
        <div data-testid="raffle-role"><span style={lab}>Leader or follower can win</span>
          {chips([['Anyone', role === null, () => pickRole(null)], ['Leaders', role === 'leader', () => pickRole('leader')], ['Followers', role === 'follower', () => pickRole('follower')]], greyed, 'raffle-role-chips')}
        </div>
      )}
      <div data-testid="raffle-aud"><span style={lab}>First time or everyone{oneOff || viewOnly ? '' : ' (same every week)'}</span>
        {chips([['New people only', aud === 'new_only', () => pickAud('new_only')], ['Everyone', aud === 'anyone', () => pickAud('anyone')]], greyed || read.audienceAdminSet, 'raffle-aud-chips')}
      </div>
      {!viewOnly && !isCourse && <div data-testid="raffle-winners"><span style={lab}>How many winners</span>
        <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 64px', alignItems: 'center', marginTop: 4, fontSize: 28 }}>
          <button type="button" aria-label="One less" disabled={greyed || winners <= 1} style={stepBtn(greyed || winners <= 1)} onClick={() => pickWinners(winners - 1)}>&minus;</button>
          <b style={{ textAlign: 'center', fontWeight: 700 }} data-testid="raffle-winners-n">{winners}</b>
          <button type="button" aria-label="One more" disabled={greyed || winners >= 10} style={stepBtn(greyed || winners >= 10)} onClick={() => pickWinners(winners + 1)}>+</button>
        </div>
      </div>}
      {(err ?? failed) && <p className="p3-error" role="alert" data-testid="raffle-failed">{err ?? failed}</p>}
      {button}
      {viewOnly && <p className="p3-note" data-testid="raffle-viewonly" style={{ fontSize: 13, color: MUTE, margin: 0 }}>View only: ask the owner.</p>}
      {gateWhy && !viewOnly && <p className="p3-note" data-testid="raffle-why">{gateWhy}</p>}
    </div>
  );
}
