import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { dayFull } from '../../r4/R4RaffleV2';
import { useGatedCopy } from '../../onboarding/gate';
import { supportLinks } from '../../../shared/support';
import type { Night } from '../eventsModel';
import { useQueryClient } from '@tanstack/react-query';
import { fetchRaffleNights, raffleNightsQueryKey, setRaffleAudience, setRaffleSeries } from './raffleApi';
import {
  COURSE_HELD, COURSE_OWNER_ONLY, COURSE_RULE, FREE_COURSE, SERIES_HELD, TRACK, chipWord, courseStop, nightOnDate, raffleNightsFor, refusedLine, seriesRefusedLine, stepOf,
  type RaffleAudience, type RaffleNight, type RaffleRead, type ReadResult,
} from './raffleModel';
import { useP3Home } from '../../data/useP3Data';
import { fetchManagedTypes, ticketKeys } from '../../../tickets/ticketsApi';
import { eventWorkspaceQueryKey, fetchEventWorkspace } from '../../../shared/runCommands';
import { parsePayment } from '../../../events/paymentModel';

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** "Message us": one link per configured support channel, never a dead one. With none configured it says so. */
export function MessageUs({ topic }: { topic: string }) {
  const s = supportLinks();
  const body = encodeURIComponent(topic);
  if (!s.whatsapp && !s.email) return <p className="p3-note" data-testid="raffle-msg-none">Contact the Bachata Calendar team to {topic.toLowerCase()}.</p>;
  return (
    <div className="p3-stack-s" data-testid="raffle-msg">
      {s.whatsapp && <a className="p3-btn p3-btn-line p3-btn-link" style={TAP} href={s.whatsapp} target="_blank" rel="noopener noreferrer" data-testid="raffle-msg-whatsapp">Message us on WhatsApp</a>}
      {s.email && <a className="p3-btn p3-btn-line p3-btn-link" style={TAP} href={`mailto:${s.email}?subject=${body}`} data-testid="raffle-msg-email">Message us by email</a>}
    </div>
  );
}

/** The 3-step track: Open, Closed, Winner. step -1 = none is current. */
export function Track({ step }: { step: number }) {
  return (
    <ol className="p3-note" style={{ display: 'flex', gap: 6, listStyle: 'none', padding: 0, margin: 0 }} aria-label="Where the raffle is" data-testid="raffle-track" data-step={step}>
      {TRACK.map((w, i) => (
        <li key={w} aria-current={i === step ? 'step' : undefined} data-testid="raffle-step" data-state={i < step ? 'done' : i === step ? 'now' : 'next'}
          style={{ flex: 1, textAlign: 'center', padding: '6px 2px', borderRadius: 8, fontWeight: i === step ? 700 : 400, border: '1px solid var(--line)', opacity: i > step ? 0.6 : 1 }}>
          {i < step ? '\u2713 ' : ''}{w}
        </li>
      ))}
    </ol>
  );
}

/** Before admin #1576 is applied: a card that says so, with a way to tell us. No RPC is called. */
export function ComingSoonRaffle() {
  const id = useId();
  const [asking, setAsking] = useState(false);
  return (
    <div className="p3-card p3-inset" data-testid="raffle-soon">
      <strong className="p3-row-t">Raffle &middot; Coming soon</strong>
      <p className="p3-note" id={id}>It will switch on per night, here. Want it sooner? Tell us.</p>
      {asking ? <MessageUs topic="Tell us you want the raffle" /> : (
        <button type="button" className="p3-btn p3-btn-line" style={TAP} aria-describedby={id} onClick={() => setAsking(true)} data-testid="raffle-soon-tell">Tell us</button>
      )}
    </div>
  );
}

/** The Raffle row of the night sheet: its chip, and a tap opens the Raffle sheet. Live only behind flags.organiserRaffleLive. */
export function RaffleRow({ night, onOpen }: { night: Night; onOpen: () => void }) {
  if (!flags.organiserRaffleLive) return <ComingSoonRaffle />;
  return <LiveRaffleRow night={night} onOpen={onOpen} />;
}

/** Is this event a course, and a free one? Read from the event's row on ANY page of the home read (the pages
 *  useRowOnAnyPage looks through, without needing the shell). Home has no such row: not a course. */
function useCourseFact(seriesId: string) {
  const home = useP3Home();
  const isCourse = (home.data?.organisers ?? []).some((o) => o.series.some((s) => s.id === seriesId && s.format === 'course'));
  // Only a course asks for its price. Free = the "free" way to pay, or a price list where all is 0, and no paid ticket.
  const ws = useQuery({ queryKey: eventWorkspaceQueryKey(seriesId), queryFn: () => fetchEventWorkspace(seriesId), enabled: isCourse });
  const s = ws.data?.series;
  const prices = (Array.isArray(s?.passes) ? s.passes as unknown[] : []).map((p) => (p as { price?: unknown } | null)?.price).filter((p): p is number => typeof p === 'number');
  const looksFree = !!s && (parsePayment(s.payment_methods).includes('free') ? !prices.some((p) => p > 0) : prices.length > 0 && prices.every((p) => p === 0));
  // The same cache entry as the Tickets screen (useManagedTypes).
  const types = useQuery({ queryKey: [...ticketKeys.all, 'manage', seriesId], queryFn: () => fetchManagedTypes(seriesId), enabled: isCourse && looksFree });
  const needs = [home, ...(isCourse ? [ws] : []), ...(looksFree ? [types] : [])];
  return {
    isCourse,
    free: looksFree && !(types.data?.types ?? []).some((t) => t.basePricePence > 0),
    // A read that is switched off (nobody signed in) will never answer, so it is not waited for.
    waiting: needs.some((q) => q.isPending && q.fetchStatus !== 'idle'),
    failed: needs.some((q) => q.isError && !q.data),
    retry: () => { for (const q of needs) if (q.isError) void q.refetch(); },
  };
}

type RaffleNightsRead = {
  isCourse: boolean; free: boolean; refetch: () => void;
  /** Every class of a course, for "which class is this"; the same as `data` on any other event. */
  all: RaffleRead | null;
} & ({ isPending: true; isError: false; data: undefined } | { isPending: false; isError: true; data: undefined } | { isPending: false; isError: false; data: ReadResult });

/** The raffle of an event as the raffle screens show it (one query key). On a course only class 1 is left, and it
 *  loads until we know whether it is a course. The stored answer keeps every class: attendance reads the same one. */
export function useRaffleNights(seriesId: string): RaffleNightsRead {
  const q = useQuery({ queryKey: raffleNightsQueryKey(seriesId), queryFn: () => fetchRaffleNights(seriesId), staleTime: 15_000 });
  const c = useCourseFact(seriesId);
  const all = q.data?.kind === 'ok' ? q.data.read : null;
  const base = { isCourse: c.isCourse, free: c.free, all, refetch: () => { c.retry(); void q.refetch(); } };
  if (q.isError || (c.failed && !q.isPending)) return { ...base, isPending: false, isError: true, data: undefined };
  if (q.isPending || c.waiting) return { ...base, isPending: true, isError: false, data: undefined };
  const data: ReadResult = all && c.isCourse ? { kind: 'ok', read: { ...all, nights: raffleNightsFor(all, true) } } : q.data;
  return { ...base, isPending: false, isError: false, data };
}

/** The "Turn off?" question, as a bottom sheet in the Timeline look. */
function TurnOffAsk({ waiting, stayOn, onKeep, onOff }: { waiting: boolean; stayOn: readonly string[]; onKeep: () => void; onOff: () => void }) {
  return (
    <div className="rtl-ask">
      <div className="scrim" onClick={onKeep} />
      <div className="rtl-sheet" role="dialog" aria-modal="true" aria-label="Turn off?" data-testid="raffle-series-ask">
        <div className="rtl-o inner">
          <div className="grab" />
          <h3>Turn off?</h3>
          {waiting && <p>People are waiting to win. If you turn it off, they miss out.</p>}
          {stayOn.length > 0 && <p className="hand" data-testid="raffle-series-stay-on">Set by hand, so they stay on: {stayOn.map(dayFull).join(', ')}.</p>}
          <div className="btns">
            <button type="button" className="quiet" onClick={onKeep}>Keep it on</button>
            <button type="button" className="go danger" onClick={onOff}>Turn off</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const NOT_SAVED = 'Not saved. Your choices are still here.';
export const UNLOCK_FIRST = 'Unlock the raffle first';
/** What a failed save says in the whole-event box: a named refusal in its own words, a raised one in the server's, else "not saved". */
export function boxLine(message: string, isCourse = false): string {
  if (message === 'holds_locked_win' || (isCourse && message === 'view_only')) return seriesRefusedLine(message, isCourse);
  if (/^[a-z_]+$/.test(message)) return refusedLine(message);
  const m = /^([a-z_]+):\s*(.+)/.exec(message);
  if (!m) return NOT_SAVED;
  const known = refusedLine(m[1]);
  return known !== refusedLine('') ? known : m[2].charAt(0).toUpperCase() + m[2].slice(1);
}
const messageOf = (e: unknown): string => String((e as { message?: unknown } | null)?.message ?? '');

/** The series switch and "who can win": one copy of the state and the two saves, for both looks. */
function useSeriesSwitch(seriesId: string, asks: boolean, box: boolean) {
  const q = useRaffleNights(seriesId);
  const qc = useQueryClient();
  const [pending, setPending] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audPending, setAudPending] = useState<RaffleAudience | null>(null);
  const [audError, setAudError] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const gated = useGatedCopy();
  if (q.isPending || q.isError || q.data.kind === 'refused') return null;
  const read = q.data.read;
  const on = pending ?? read.seriesEnabled;
  const locked = read.adminLocked;
  // organiser_raffle_series_set_v1 only lets an owner or admin through: a manager/contributor would just get an error.
  const { isCourse } = q;
  const ownerOnly = (box || isCourse || flags.organiserTeamGuardsA) && read.role !== null && read.role !== 'owner' && read.role !== 'admin';
  const today = londonTodayKey();
  const isComing = (n: RaffleNight) => n.date >= today && n.chip !== 'cancelled' && n.chip !== 'past';
  const coming = read.nights.filter(isComing);
  // A winner already holds a place on a coming event: the server refuses to switch off, so say so before the tap.
  // On a course the server looks at every class, so this does too. There only a winner holds a place:
  // a night is "locked" as soon as anyone is in the draw, and the server still allows the switch off then.
  const held = asks && read.seriesEnabled && (q.all?.nights ?? []).filter(isComing).some((n) => (isCourse ? !!n.winner : n.locked));
  // Ask whenever a coming event (not cancelled) has the raffle on: everyone in the draw could win there.
  // (Entries on a date are only attendance plus wins, so they say nothing about who is waiting.)
  const waiting = coming.some((n) => n.raffleOn);
  // Dates switched on by hand keep their own switch when the main one goes off.
  const stayOn = coming.filter((n) => n.override === true).map((n) => n.date);
  const disabled = locked || held || !read.canEdit || ownerOnly || pending !== null;
  const flip = async (sure = false) => {
    if (disabled) return;
    const next = !on;
    if (asks && !next && !sure && waiting) { setAsk(true); return; }
    setAsk(false);
    setPending(next);
    setError(null);
    try {
      if (!(await setRaffleSeries(seriesId, next))) throw new Error('refused');
      await qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
    } catch (e) {
      setError(box ? boxLine(messageOf(e), isCourse) : seriesRefusedLine(messageOf(e), isCourse));
      // The save may have landed with its reply lost: read again so the switch shows the truth.
      void qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
    } finally {
      setPending(null);
    }
  };
  const audience = audPending ?? read.audience;

  const audOff = !read.canEdit || read.audienceAdminSet || ownerOnly;
  const pick = async (next: RaffleAudience) => {
    if (audOff || audPending !== null || next === audience) return;
    setAudPending(next);
    setAudError(null);
    try {
      const r = await setRaffleAudience(seriesId, next);
      if (!r.ok) throw new Error(r.reason ?? 'refused');
      await qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
    } catch (e) {
      // null = the onboarding gate sheet is the answer, so no error line
      setAudError(gated(e, () => (box ? boxLine(messageOf(e), isCourse) : 'Could not change who can win. Try again.')));
    } finally {
      setAudPending(null);
    }
  };
  return { isCourse, free: q.free, read, on, locked, ownerOnly, held, waiting, stayOn, disabled, saving: pending !== null, flip, ask, setAsk, error, audience, audOff, pick, audError };
}

const AUDIENCE = [['new_only', 'New people only', 'People who have been to your events before can\u2019t win.'], ['anyone', 'Anyone', 'Anyone can win, including regulars.']] as const;

/** Top of the Raffle page: one switch for the whole series, and who can win. Optimistic; reverts with a message on failure.
 *  `box`: inside the editor's RaffleBox, always in the drawn look; `unlocks`: the viewer has the Lock control beside it. */
export function SeriesSwitchCard({ seriesId, box = false, unlocks = false }: { seriesId: string; box?: boolean; unlocks?: boolean }) {
  const s = useSeriesSwitch(seriesId, box || flags.organiserLookNight, box);
  if (!s) return null;
  const { read, on, locked, ownerOnly, disabled, flip, error, audience, audOff, pick, audError, isCourse, free } = s;
  const drawn = box || flags.organiserLookNight;
  // A free course: nothing to switch on. One that still has it On can only switch it Off.
  if (free && !read.seriesEnabled) {
    return <div className={drawn ? 'in' : 'p3-card p3-inset'} data-testid="raffle-series-card"><p className={drawn ? 'lbl' : 'p3-row-t'}>Raffle</p><p className={drawn ? 'hint' : 'p3-note'} data-testid="raffle-free-course">{FREE_COURSE}</p></div>;
  }
  if (box || flags.organiserLookNight) {
    // Why the switch is greyed, most final first. Message links only where a message can change it.
    const lock = isCourse && (ownerOnly || !read.canEdit) ? { t: COURSE_OWNER_ONLY, msg: false, id: 'raffle-series-owner-only' }
      : s.held ? { t: isCourse ? COURSE_HELD : SERIES_HELD, msg: !unlocks, id: 'raffle-series-held' }
      : locked && unlocks ? { t: UNLOCK_FIRST, msg: false, id: 'raffle-series-unlock-first' }
      : locked ? { t: on ? 'Bachata Calendar has locked this raffle. Message us to change it.' : 'Switched off by Bachata Calendar. Message us to change this.', msg: true, id: on ? 'raffle-series-locked-on' : 'raffle-series-locked-note' }
        : ownerOnly || !read.canEdit ? { t: 'Only an owner can switch this. Ask an owner.', msg: false, id: 'raffle-series-owner-only' } : null;
    const links = supportLinks();
    return (
      <>
        {lock && (
          <div className="ban" data-testid={lock.id}>
            <svg className="lock-i" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="2" /><path d="M7 9V6a3 3 0 0 1 6 0v3" /></svg>
            <div>
              <span>{lock.t}</span>
              {lock.msg && (links.whatsapp || links.email) && (
                <div className="msgs" data-testid="raffle-msg">
                  {links.whatsapp && <a className="msg" href={links.whatsapp} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>}
                  {links.email && <a className="msg" href={`mailto:${links.email}?subject=${encodeURIComponent('Change the raffle')}`}>Message us by email</a>}
                </div>
              )}
            </div>
          </div>
        )}
        {error && <div className="ban err" role="alert" data-testid="raffle-series-error"><span>{error}</span></div>}
        <div className="in" data-testid="raffle-series-card">
          <p className="lbl">Raffle</p>
          <div className={`seg2${disabled ? ' dis' : ''}`} role="group" aria-label="Raffle" data-testid="raffle-series-switch" data-on={on ? '1' : '0'}>
            <button type="button" className="on" aria-pressed={on} disabled={disabled} onClick={() => { if (!on) void flip(); }}>On</button>
            <button type="button" aria-pressed={!on} disabled={disabled} onClick={() => { if (on) void flip(); }}>Off</button>
          </div>
          {s.saving ? <p className="savl" role="status"><i />Saving&hellip;</p>
            : (isCourse || !lock) && <p className="hint" data-testid="raffle-series-hint">{free ? FREE_COURSE : isCourse ? COURSE_RULE : 'Default for every event. Events you set by hand stay as they are.'}</p>}
          {on && !free && (
            <div className="who" data-testid="raffle-audience">
              <p className="lbl" data-testid="raffle-audience-label">Who can win{read.audienceAdminSet && !box ? ': Set in the raffle list' : ''}</p>
              {box && read.audienceAdminSet ? <p className="mut" data-testid="raffle-audience-set">{AUDIENCE.find(([v]) => v === audience)?.[1]}. Set in the raffle list</p> : AUDIENCE.map(([val, label, note]) => (
                <button key={val} type="button" className="rad" aria-pressed={audience === val} disabled={audOff || !!lock} onClick={() => void pick(val)} data-testid={`raffle-audience-${val}`}>
                  <i /><span><b>{label}</b><small>{note}</small></span>
                </button>
              ))}
              {audError && <p className="erm" role="alert" style={{ marginTop: 6 }} data-testid="raffle-audience-error">{audError}</p>}
            </div>
          )}
        </div>
        {s.ask && on && !disabled && <TurnOffAsk waiting={s.waiting} stayOn={s.stayOn} onKeep={() => s.setAsk(false)} onOff={() => void flip(true)} />}
      </>
    );
  }
  return (
    <div className="p3-card p3-inset" data-testid="raffle-series-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div className="p3-grow">
          <strong className="p3-row-t">Raffle</strong>
          {locked && !flags.organiserMatchEventPage && <span className="p3-tag" data-testid="raffle-series-chip" style={{ marginLeft: 8 }}>Switched off by admin</span>}
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label={`Raffle: ${on ? 'On' : 'Off'}`} disabled={disabled} onClick={() => void flip()}
          data-testid="raffle-series-switch" style={{ ...TAP, display: 'flex', alignItems: 'center', gap: 8, opacity: locked ? 0.5 : 1 }}>
          <span>Raffle: {on ? 'On' : 'Off'}</span>
          <span style={{ display: 'block', width: 44, height: 26, borderRadius: 13, position: 'relative', background: on ? 'var(--p3-accent, #7c3aed)' : '#6b7280' }}>
            <span style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: 10, background: '#fff' }} />
          </span>
        </button>
      </div>
      {locked && flags.organiserMatchEventPage && <p className="p3-note" data-testid="raffle-series-locked-note">Switched off by Bachata Calendar. Message us to change this.</p>}
      <p className="p3-note" data-testid="raffle-series-hint">{free ? FREE_COURSE : isCourse ? COURSE_RULE : 'Default for every night. Nights you set by hand stay as they are.'}</p>
      {ownerOnly && <p className="p3-note" data-testid="raffle-series-owner-only">{isCourse ? COURSE_OWNER_ONLY : 'Only an owner can switch this. Ask an owner.'}</p>}
      {on && !free && (
        <div data-testid="raffle-audience">
          <strong className="p3-row-t" data-testid="raffle-audience-label">Who can win{read.audienceAdminSet ? ': Set in the raffle list' : ''}</strong>
          <div role="group" aria-label="Who can win" style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            {([['new_only', 'New people only'], ['anyone', 'Anyone']] as const).map(([val, label]) => {
              const sel = audience === val;
              return (
                <button key={val} type="button" aria-pressed={sel} disabled={audOff} onClick={() => void pick(val)} data-testid={`raffle-audience-${val}`}
                  style={{ ...TAP, flex: 1, opacity: audOff ? 0.5 : 1, border: '1px solid #d0d5dd', borderRadius: 8, background: 'transparent', color: 'inherit',
                    ...(sel ? { background: 'var(--p3-accent, #7c3aed)', color: '#fff', borderColor: 'var(--p3-accent, #7c3aed)' } : {}) }}>
                  {label}
                </button>
              );
            })}
          </div>
          <p className="p3-note" data-testid="raffle-audience-note">{audience === 'anyone' ? 'Anyone can win, including regulars.' : 'People who have been to your events before can\u2019t win.'}</p>
          {audError && <p className="p3-error" role="alert" data-testid="raffle-audience-error">{audError}</p>}
        </div>
      )}
      {locked && <p className="p3-note" data-testid="raffle-series-locked">Locked. Message us to change this.</p>}
      {error && <p className="p3-error" role="alert" data-testid="raffle-series-error">{error}</p>}
    </div>
  );
}

export function rowFor(read: RaffleRead, night: Night): RaffleNight | null {
  return nightOnDate(read, night.date);
}

function LiveRaffleRow({ night, onOpen }: { night: Night; onOpen: () => void }) {
  const q = useRaffleNights(night.seriesId);
  const why = useId();
  if (q.isPending) return <div className="p3-card p3-inset" data-testid="raffle-loading" aria-busy="true"><strong className="p3-row-t">Raffle</strong><p className="p3-note">Loading&hellip;</p></div>;
  if (q.isError) {
    return (
      <div className="p3-card p3-inset" data-testid="raffle-error">
        <strong className="p3-row-t">Raffle</strong>
        <p className="p3-note" role="alert">We couldn&rsquo;t load the raffle. Nothing was changed.</p>
        <button type="button" className="p3-btn p3-btn-line" style={TAP} onClick={() => void q.refetch()} data-testid="raffle-retry">Try again</button>
      </div>
    );
  }
  if (q.data.kind === 'refused') {
    return <div className="p3-card p3-inset" data-testid="raffle-noaccess"><strong className="p3-row-t">Raffle</strong><p className="p3-note">Raffles are managed by this page&rsquo;s team. Ask an owner.</p></div>;
  }
  const n = rowFor(q.data.read, night);
  const stop = q.isCourse && q.all ? courseStop(q.all, n, q.free) : null;
  if (stop) return <div className="p3-card p3-inset" data-testid="raffle-course-note"><strong className="p3-row-t">Raffle</strong><p className="p3-note">{stop}</p></div>;
  if (!n) return <div className="p3-card p3-inset" data-testid="raffle-nonight"><strong className="p3-row-t">Raffle</strong><p className="p3-note" id={why}>This event has no raffle information yet.</p></div>;
  return (
    <button type="button" className="p3-row p3-row-link" style={{ minHeight: 56, width: '100%', textAlign: 'left' }} onClick={onOpen} data-testid="raffle-row" data-chip={n.chip}>
      <span className="p3-grow"><span className="p3-row-t" style={{ display: 'block' }}>Raffle</span></span>
      <span className="p3-tag" data-testid="raffle-chip">{chipWord(n)}</span>
    </button>
  );
}

export { stepOf };
