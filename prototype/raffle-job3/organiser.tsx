// MOCKUP ONLY: the organiser raffle screens (white) with made-up data. The made-up server below answers the
// reads and saves in the page's memory; nothing leaves the machine and nothing is saved.
import { useEffect, useState, type ReactNode } from 'react';
import type { Night } from '@/modules/organiser/p3/events/eventsModel';
import { TurnOffAsk } from '@/modules/organiser/p3/events/raffle/RaffleParts';
import { PastDateSheet } from '@/modules/organiser/p3/r4/PastSheets';
import { R4RafflePage } from '@/modules/organiser/p3/r4/R4Raffle';
import { dayFull } from '@/modules/organiser/p3/r4/R4RaffleV2';
import { londonTodayKey } from '@/lib/londonDate';
import { PARTY, SERIES, qc, type Case } from './data';

const PATH = '/organiser/events/drawing/raffle';
// Made-up Fridays. Coming dates are after the day this was drawn (24 Dec 2026); past ones before it.
const WEEKS = ['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05', '2027-02-12', '2027-02-19', '2027-02-26', '2027-03-05', '2027-03-12'];
const HAND = [WEEKS[2], WEEKS[4]];
type Row = Record<string, unknown>;
const night = (date: string, over: Row = {}): Row => ({ occurrence_id: `o-${date}`, date, chip: 'open', raffle_on: true, entries_count: 12, can_set: true, ...over });
const off = (date: string) => night(date, { chip: 'closed', raffle_on: false, entries_count: 0 });
const won = (date: string, names: (string | null)[], over: Row = {}, came: (string | null)[] = []) =>
  night(date, { chip: 'drawn', can_set: false, winners: names.map((first_name, i) => ({ first_name, win_id: `w-${date}-${i}`, came: came[i] ?? null, scanned: false })), winner: { first_name: names[0] }, ...over });
const waiting = () => WEEKS.map((d) => night(d));
const MANY = () => [won(WEEKS[0], ['Ana', 'Ben', 'Cleo']), won(WEEKS[1], ['Dee']), ...WEEKS.slice(2).map((d) => night(d))];
const PAST = () => [
  won('2026-12-18', ['Ana'], { chip: 'past' }), won('2026-12-11', ['Eli', 'Fay'], { chip: 'past' }), night('2026-12-04', { chip: 'past', can_set: false }),
  won('2026-11-27', ['Gus'], { chip: 'past' }), night('2026-11-20', { chip: 'past', can_set: false }), won('2026-11-13', ['Hana'], { chip: 'past' }),
];

/** The made-up server: one read per case, changed only by this page's own taps. */
interface Server { read: Row; readFail?: boolean; seriesSet?: 'fail' | 'never'; audience?: 'fail'; came?: 'fail'; count?: 'fail' }
let server: Server = { read: {} };
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const fn = /\/rpc\/([a-z0-9_]+)/.exec(String(input instanceof Request ? input.url : input))?.[1];
  const args = (() => { try { return JSON.parse(String(init?.body ?? '{}')) as Row; } catch { return {}; } })();
  await new Promise((r) => setTimeout(r, 150));
  if (fn === 'organiser_raffle_nights_v1') { if (server.readFail) throw new TypeError('made-up: no signal'); return json(server.read); }
  if (fn === 'organiser_raffle_series_set_v1') {
    if (server.seriesSet === 'never') return new Promise<Response>(() => {});
    if (server.seriesSet === 'fail') throw new TypeError('made-up: no signal');
    const on = args.p_enabled === true;
    const nights = (server.read.nights as Row[]).map((n) => (n.chip === 'open' || n.chip === 'closed') && !HAND_NOW.includes(String(n.date)) ? { ...n, raffle_on: on, chip: on ? 'open' : 'closed', winners: undefined, winner: undefined } : (on ? n : HAND_NOW.includes(String(n.date)) ? n : { ...n, chip: 'closed', raffle_on: false, winners: undefined, winner: undefined }));
    server.read = { ...server.read, series_raffle_enabled: on, nights };
    return json({ ok: true });
  }
  if (fn === 'organiser_raffle_audience_set_v1') {
    if (server.audience === 'fail') throw new TypeError('made-up: no signal');
    server.read = { ...server.read, series_raffle_audience: args.p_audience };
    return json({ ok: true });
  }
  if (fn === 'organiser_raffle_night_set_v1') {
    const on = args.p_enabled === true;
    server.read = { ...server.read, nights: (server.read.nights as Row[]).map((n) => (n.occurrence_id === args.p_occurrence_id ? { ...n, raffle_on: on, chip: on ? 'open' : 'closed' } : n)) };
    return json({ ok: true });
  }
  if (fn === 'raffle_organiser_came_v1') {
    if (server.came === 'fail') throw new TypeError('made-up: no signal');
    return json({ status: 'saved' });
  }
  if (fn) throw new TypeError('made-up server: not drawn');
  return realFetch(input, init);
};
let HAND_NOW: string[] = [];

/** Taps the real controls so the case opens in its state. */
function Tap({ ids }: { ids: string[] }) {
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      const el = document.querySelector<HTMLElement>(ids[i]);
      if (el && !(el as HTMLButtonElement).disabled) { el.click(); if (++i === ids.length) clearInterval(t); }
    }, 300);
    return () => clearInterval(t);
  }, [ids]);
  return null;
}

const Shell = ({ children }: { children: ReactNode }) => (
  <div className="p3-theme r4-look" data-theme="light" style={{ minHeight: 0, background: '#fff' }}><main className="r4-main p3-main">{children}</main></div>
);

interface Opt { over?: Row; hand?: boolean; set?: Partial<Server>; taps?: string[]; running?: string; noCount?: boolean }
function Page({ nights, o = {} }: { nights: Row[]; o?: Opt }) {
  const [ready] = useState(() => {
    server = { read: { ok: true, series_id: SERIES, can_edit: true, role: 'owner', series_raffle_enabled: true, nights, ...o.over }, ...o.set };
    HAND_NOW = o.hand ? HAND : [];
    if (!o.noCount) for (const n of nights) qc.setQueryData(['organiser-past-night-count', SERIES, n.occurrence_id], { ticketsSold: 58, cameIn: 41 });
    return true;
  });
  const today = londonTodayKey();
  const next = nights.map((n) => String(n.date)).filter((d) => d >= today).sort()[0] ?? null;
  const n: Night | null = next ? ({ key: next, seriesId: SERIES, name: PARTY, date: next, dayLabel: dayFull(next), sub: '', canEdit: true, canDelete: false, moreDates: 0, openId: SERIES } as unknown as Night) : null;
  if (!ready) return null;
  return <Shell><R4RafflePage id={SERIES} name={PARTY} night={n} today={today} stayOn={o.hand ? HAND : undefined} runningOcc={o.running} />{o.taps && <Tap ids={o.taps} />}</Shell>;
}

/** Bachata Calendar admin (another repo): a stand-in only, to draw the same question on a white screen. */
function AdminStandIn({ start }: { start: 'on' | 'ask' }) {
  const [on, setOn] = useState(true);
  const [ask, setAsk] = useState(start === 'ask');
  const [lock, setLock] = useState(false);
  const lines = on ? [[WEEKS[3], 'off']] : HAND.map((d) => [d, 'on']);
  return (
    <div className="rtl-o" data-testid="admin-stand-in" style={{ minHeight: 600 }}>
      <header className="bar"><button type="button" className="bk" aria-label="Back">&larr;</button><div><small>Admin &middot; {PARTY}</small><h1>Raffle</h1></div></header>
      <div className="in">
        <p className="lbl">Raffle</p>
        <div className="seg2" role="group" aria-label="Raffle">
          <button type="button" className="on" aria-pressed={on} onClick={() => setOn(true)}>On</button>
          <button type="button" aria-pressed={!on} onClick={() => { if (on) setAsk(true); }}>Off</button>
        </div>
        <div style={{ marginTop: 18 }}>
          {lines.map(([d, w]) => <div className="adl" key={d}><span>{dayFull(d)}: raffle is {w}</span><button type="button" className="sm">Use main switch</button></div>)}
          <div className="adl"><span><b>Lock</b><small>Organiser cannot change it.</small></span>
            <button type="button" className="togb" role="switch" aria-checked={lock} aria-label="Lock" onClick={() => setLock(!lock)}><span className="tog"><i /></span></button>
          </div>
        </div>
      </div>
      {ask && on && <TurnOffAsk waiting stayOn={[]} onKeep={() => setAsk(false)} onOff={() => { setOn(false); setAsk(false); }} />}
    </div>
  );
}

const OFF = '.seg2 button:nth-child(2)';
const SURE = 'button.go.danger';
const PASTLINK = '[data-testid="r4-raffle-past"]';
const DATE = '[data-testid="pst-old"][data-date="2026-12-18"]';
const page = (label: string, nights: () => Row[], o?: Opt): Case => ({ label, path: PATH, el: () => <Page nights={nights()} o={o} /> });
const pastWith = (first: Row, o: Opt = {}): Opt => ({ ...o, taps: [PASTLINK, DATE, ...(o.taps ?? [])] });
const past = (label: string, first: Row, o: Opt = {}): Case => page(label, () => [...MANY(), first, ...PAST().slice(1)], pastWith(first, o));
const D18 = '2026-12-18';

const setup: Record<string, Case> = {
  '1-many': page('Organiser. Raffle list: many events (rows open that date in the organiser\u2019s events)', MANY),
  '1-more': page('Raffle list: after Show more', MANY, { taps: ['[data-more]'] }),
  '1-nextopen': page('Next event: raffle open', waiting),
  '1-nextoff': page('Next event: off, set by hand', () => [off(WEEKS[0]), ...WEEKS.slice(1).map((d) => night(d))], { hand: false }),
  '1-nextlocked': page('Next event: locked, a winner is picked', () => [night(WEEKS[0], { chip: 'locked', can_set: false }), ...WEEKS.slice(1).map((d) => night(d))]),
  '1-viewonly': page('Team member: can look, not change', waiting, { over: { can_edit: false, role: 'contributor', view_only_reason: 'ask an owner' } }),
  '1-one': page('One event', () => [night(WEEKS[0])]),
  '1-cancelled': page('One cancelled, one off', () => [won(WEEKS[0], ['Ana', 'Ben', 'Cleo']), won(WEEKS[1], ['Dee']), night(WEEKS[2], { chip: 'cancelled', raffle_on: false, can_set: false }), off(WEEKS[3]), night(WEEKS[4])]),
  '1-none': page('No coming event', PAST),
  '1-error': page('Could not load (no signal)', MANY, { set: { readFail: true } }),
  'sheet-close': page('Close the raffle? (the open/close sheet)', waiting, { taps: ['[data-testid="r4-raffle-action"]'] }),
  'sheet-open': page('Open a raffle for this event? (the open/close sheet)', () => [off(WEEKS[0]), ...WEEKS.slice(1).map((d) => night(d))], { taps: ['[data-testid="r4-raffle-action"]'] }),
  '2-ask': page('Turning it off: it asks first', MANY, { taps: [OFF] }),
  '2-hand': page('Turning it off: some events set by hand', MANY, { hand: true, taps: [OFF] }),
  '2-nothing': page('Nobody entered yet: it still asks, because a coming event has the raffle on', () => WEEKS.map((d) => night(d, { entries_count: 0 })), { taps: [OFF] }),
  '2-nocoming': page('No coming event with the raffle on: off at once, no question', () => [...PAST(), ...WEEKS.slice(0, 3).map(off), night(WEEKS[3], { chip: 'cancelled', can_set: false })], { taps: [OFF] }),
  '2-saving': page('Saving', () => WEEKS.map((d) => night(d, { entries_count: 0 })), { set: { seriesSet: 'never' }, taps: [OFF, SURE] }),
  '2-off': page('After Turn off: off', MANY, { taps: [OFF, SURE] }),
  '2-offhand': page('After Turn off: the two set by hand stay on', MANY, { hand: true, taps: [OFF, SURE] }),
  '3-winner': page('Cannot turn off: a winner has a place', () => [won(WEEKS[0], ['Ana'], { chip: 'locked', locked: true }), ...WEEKS.slice(1).map((d) => night(d))]),
  '3-admin': page('Cannot turn off: we locked it', MANY, { over: { series_raffle_locked: true } }),
  '3-owner': page('Cannot turn off: not the owner', MANY, { over: { role: 'manager' } }),
  '3-failed': page('Turn off did not save (no signal)', MANY, { set: { seriesSet: 'fail' }, taps: [OFF, SURE] }),
  '3-whoset': page('Who can win: set by Bachata Calendar', MANY, { over: { series_raffle_audience_admin_set: true } }),
  '3-whofail': page('Who can win did not save', MANY, { set: { audience: 'fail' }, taps: ['[data-testid="raffle-audience-anyone"]'] }),
};

const after: Record<string, Case> = {
  '6-list': page('Organiser. Past events: the list', () => [...MANY(), ...PAST()], { taps: [PASTLINK] }),
  '6-nolist': page('Past events: empty list', MANY, { taps: [PASTLINK] }),
  '6-ask': past('Past event: did the winner come?', won(D18, ['Ana'], { chip: 'past' })),
  '6-many': past('Past event: three winners', won(D18, ['Ana', 'Ben', 'Cleo'], { chip: 'past' }, ['yes', null, 'no'])),
  '6-noshow': past('Past event: the winner did not come', won(D18, ['Ana'], { chip: 'past' }, ['no'])),
  '6-running': past('Party still on: Yes and No wait', won(D18, ['Ana'], { chip: 'past' }), { running: `o-${D18}` }),
  '6-scanned': past('Scanned at the door', night(D18, { chip: 'past', can_set: false, winners: [{ first_name: 'Ana', win_id: 'w-s', came: 'yes', scanned: true }], winner: { first_name: 'Ana' } })),
  '6-failed': past('Answer did not save (no signal)', won(D18, ['Ana'], { chip: 'past' }), { set: { came: 'fail' }, taps: ['.yn button'] }),
  '6-noname': past('Name not shown', won(D18, [null], { chip: 'past' })),
  '6-viewonly': past('Team member: view only', won(D18, ['Ana'], { chip: 'past' }), { over: { can_edit: false, role: 'contributor', view_only_reason: 'ask an owner' } }),
  '6-nowinner': past('No raffle winner', night(D18, { chip: 'past', can_set: false })),
  '6-cancelled': { label: 'Cancelled past event', path: PATH, el: () => <Shell><div className="rtl-o" /><PastDateSheet d={{ seriesId: SERIES, date: D18, occ: `o-${D18}`, cancelled: true }} name={PARTY} onClose={() => undefined} /></Shell> },
  '6-error': past('Past event could not load', won(D18, ['Ana'], { chip: 'past' }), { noCount: true }),
  '11-on': { label: 'Admin stand-in (prototype only): on', path: PATH, el: () => <Shell><AdminStandIn start="on" /></Shell> },
  '11-ask': { label: 'Admin stand-in: Turn off?', path: PATH, el: () => <Shell><AdminStandIn start="ask" /></Shell> },
  '11-off': { label: 'Admin stand-in: after Turn off', path: PATH, el: () => <Shell><AdminStandIn start="ask" /><Tap ids={[SURE]} /></Shell> },
};

export const CASES = { setup, after };
