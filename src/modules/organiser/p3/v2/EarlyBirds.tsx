import type { CSSProperties } from 'react';
import { formatPence, isoToLondonInput, londonInputToIso, penceOf, poundsText } from '../../tickets/ticketModel';
import { MAX_STEPS, type PriceStep } from '../../tickets/priceSteps';
import { V2 } from './copy';

const T = V2.ticketSheet;

/** One early bird tier: its price, the London date it runs until and the time of day on that date ("HH:MM"). */
export interface Bird { price: string; until: string; time: string }

/** The last minute of the day: the whole Until date counts (stored as next-day 00:00 London, as before times existed). */
export const WHOLE_DAY = '23:59';

const DAY = 86_400_000;
const shiftDay = (ymd: string, by: number): string => new Date(Date.parse(`${ymd}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10);

/** "Until Tuesday" means the new price starts the next morning, London time. Whole days only (Ways-in guide, summary). */
export const untilToInstant = (until: string): string | null => (/^\d{4}-\d{2}-\d{2}$/.test(until) ? londonInputToIso(`${shiftDay(until, 1)}T00:00`) : null);
export const instantToUntil = (iso: string): string => shiftDay(isoToLondonInput(iso).slice(0, 10), -1);

const timeOf = (time: string | undefined): string => (time && /^\d{2}:\d{2}$/.test(time) ? time : WHOLE_DAY);

/**
 * Until date + time -> the instant the next price starts. 23:59 (or no time) = the whole day, the SAME instant
 * untilToInstant gives; any other time = that exact London minute. null = no date, or a time the UK clocks skip.
 */
export const birdToInstant = (until: string, time?: string): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return null;
  const t = timeOf(time);
  if (t === WHOLE_DAY) return untilToInstant(until);
  const iso = londonInputToIso(`${until}T${t}`);
  // a minute that does not exist (clocks go forward) comes back as another wall-clock time
  return iso && isoToLondonInput(iso) === `${until}T${t}` ? iso : null;
};

/** Stored instant -> Until date + time. London 00:00 = the whole previous day (23:59); any other minute as stored. */
export const instantToBird = (iso: string): { until: string; time: string } => {
  const s = isoToLondonInput(iso);
  const hm = s.slice(11, 16);
  return hm === '00:00' ? { until: shiftDay(s.slice(0, 10), -1), time: WHOLE_DAY } : { until: s.slice(0, 10), time: hm };
};

/**
 * Stored shape -> sheet shape. A type keeps a BASE price and up to 3 later steps; the sheet shows the price
 * everyone ends up paying plus one early bird row per earlier price (the last step's price is the main price).
 */
export function formOfStored(basePence: number, steps: readonly PriceStep[]): { price: string; birds: Bird[] } {
  if (!steps.length) return { price: basePence ? poundsText(basePence) : '', birds: [] };
  const prices = [basePence, ...steps.map((s) => s.pricePence)];
  return {
    price: poundsText(prices[prices.length - 1]),
    birds: steps.map((s, i) => ({ price: poundsText(prices[i]), ...instantToBird(s.effectiveFrom) })),
  };
}

export interface Wanted { basePence: number; steps: { at: string; pence: number }[] }

/** Sheet shape -> the base price and steps to store, or an error line the person can act on. Steps go in INSTANT order. */
export function wantedOf(free: boolean, price: string, birds: readonly Bird[]): Wanted | { error: string } {
  if (free) return { basePence: 0, steps: [] };
  const main = penceOf(price);
  if (main === null || main <= 0) return { error: T.priceBad };
  if (!birds.length) return { basePence: main, steps: [] };
  if (birds.length > MAX_STEPS) return { error: T.birdMax };
  const rows = birds.map((b) => ({ pence: penceOf(b.price), at: birdToInstant(b.until, b.time) }));
  if (rows.some((r) => r.pence === null || r.pence <= 0 || !r.at)) return { error: T.birdBad };
  const ms = rows.map((r) => Date.parse(r.at as string));
  if (new Set(ms).size !== ms.length) return { error: T.birdSameTime };
  const sorted = rows.map((r, i) => ({ ...r, ms: ms[i] })).sort((a, b) => a.ms - b.ms);
  const prices = [...sorted.map((r) => r.pence as number), main];
  return { basePence: prices[0], steps: sorted.map((r, i) => ({ at: r.at as string, pence: prices[i + 1] })) };
}

/** The line under a card that stops a save, or '' (a locked tier is history: never checked). */
export function birdProblem(birds: readonly Bird[], i: number, now = Date.now()): string {
  const b = birds[i];
  if (!b.until) return T.birdNoDate;
  const at = birdToInstant(b.until, b.time);
  if (!at) return T.birdNoSuchTime;
  if (Date.parse(at) <= now) return T.birdPast;
  if (birds.some((o, k) => k !== i && birdToInstant(o.until, o.time) === at)) return T.birdSameTime;
  return '';
}

/** Prototype rule: an early price at or above the main price (a warning only). */
const birdLooksWrong = (price: string, b: Bird): boolean => {
  const main = penceOf(price);
  const p = penceOf(b.price);
  return main !== null && p !== null && p >= main;
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2027-03-20" -> "Sat 20 Mar". */
export const dayWords = (ymd: string): string => {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};
/** "18:00" -> "6:00pm". */
export const clockWords = (hm: string): string => {
  const h = Number(hm.slice(0, 2));
  return `${h % 12 || 12}:${hm.slice(3, 5)}${h >= 12 ? 'pm' : 'am'}`;
};

const C = { ink: '#1d0a03', mut: '#5f5248', line: '#e4dbd2', acc: '#f0703a', soft: '#fbf6f1', bad: '#b42318' };
const S: Record<string, CSSProperties> = {
  h: { fontSize: 17, fontWeight: 700, margin: 0, color: C.ink },
  hint: { fontSize: 13, lineHeight: '18.2px', color: C.mut, margin: 0 },
  err: { fontSize: 13, lineHeight: '18.2px', color: C.bad, margin: 0, fontWeight: 600 },
  warn: { fontSize: 13, lineHeight: '18.2px', color: C.bad, margin: 0 },
  lab: { fontSize: 13, fontWeight: 600, color: C.mut },
  grp: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 },
  tier: { border: `1px solid ${C.line}`, borderRadius: 15, padding: 12, display: 'flex', flexDirection: 'column', gap: 12, background: '#fff' },
  th: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tag: { fontSize: 12, fontWeight: 700, background: C.soft, borderRadius: 10, padding: '3px 8px', color: C.mut },
  rm: { minHeight: 44, minWidth: 44, padding: '0 8px', border: 0, background: 'none', color: C.bad, fontSize: 15, fontWeight: 600 },
  r2: { display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 8 },
  btn: { boxSizing: 'border-box', minHeight: 52, borderRadius: 15, border: `1px solid ${C.line}`, background: '#fff', fontSize: 17, fontWeight: 600, width: '100%', color: C.ink },
  lad: { background: C.soft, borderRadius: 15, padding: 14, display: 'flex', flexDirection: 'column' },
  ladT: { fontSize: 13, fontWeight: 700, color: C.mut, marginBottom: 10 },
};
const fld = (bad: boolean, off: boolean, x: CSSProperties = {}): CSSProperties => ({
  boxSizing: 'border-box', width: '100%', minWidth: 0, minHeight: 52, border: `1px solid ${bad ? C.bad : C.line}`, borderRadius: 15, padding: '0 12px', fontSize: 17,
  color: off ? C.mut : C.ink, background: off ? C.soft : '#fff', fontFamily: 'inherit', ...x,
});

function Ladder({ price, birds }: { price: string; birds: readonly Bird[] }) {
  const rows = birds
    .map((b) => ({ b, at: birdToInstant(b.until, b.time), p: penceOf(b.price) }))
    .filter((r): r is { b: Bird; at: string; p: number } => !!r.at && r.p !== null && r.p > 0)
    .sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  const main = penceOf(price);
  if (!rows.length || main === null || main <= 0) return null;
  const step = (key: string, last: boolean, money: string, small: string) => (
    <div key={key} style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 10, position: 'relative', paddingBottom: last ? 0 : 12 }}>
      {last ? null : <span aria-hidden style={{ position: 'absolute', left: 5, top: 14, bottom: -2, width: 2, background: C.line }} />}
      <i aria-hidden style={{ width: 12, height: 12, borderRadius: '50%', background: last ? C.acc : C.ink, marginTop: 4, position: 'relative', zIndex: 1, display: 'block' }} />
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.35, color: C.ink }}>
        <b style={{ fontSize: 17 }}>{money}</b>
        <small style={{ display: 'block', fontSize: 13, color: C.mut }}>{small}</small>
      </p>
    </div>
  );
  return (
    <div style={S.lad} data-testid="eb-ladder">
      <div style={S.ladT}>{T.ladderTitle}</div>
      {rows.map((r, i) => step(String(i), false, formatPence(r.p), T.ladderUntil(dayWords(r.b.until), clockWords(timeOf(r.b.time)))))}
      {step('main', true, formatPence(main), T.ladderAfter)}
    </div>
  );
}

/**
 * Early bird tier cards (one per tier: price, Until date + time), the "What buyers pay" ladder and the add button.
 * locked[i] = that tier has started (history): fields locked, no Remove; running[i] = its price is the one selling now.
 */
export function EarlyBirds(p: { price: string; birds: Bird[]; oneOff: boolean; disabled?: boolean; locked?: readonly boolean[]; running?: readonly boolean[]; onChange: (b: Bird[]) => void }) {
  const mainPence = penceOf(p.price);
  const main = mainPence !== null && mainPence > 0 ? formatPence(mainPence) : T.theMainPrice;
  const set = (i: number, patch: Partial<Bird>) => p.onChange(p.birds.map((b, k) => (k === i ? { ...b, ...patch } : b)));
  return (
    <div data-testid="eb" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={S.h}>{T.birdsLabel}</p>
      {p.birds.map((b, i) => {
        const lock = !!p.locked?.[i];
        const off = lock || !!p.disabled;
        const time = timeOf(b.time);
        const problem = lock ? '' : birdProblem(p.birds, i);
        return (
          <div key={i} data-testid={`eb-row-${i}`} style={S.tier}>
            <div style={S.th}>
              <b style={{ fontSize: 15 }}>{T.birdN(i + 1)}</b>
              {lock
                ? (p.running?.[i] ? <span style={S.tag} data-testid={`eb-tag-${i}`}>{T.birdRunning}</span> : null)
                : <button type="button" data-testid={`eb-del-${i}`} aria-label={T.birdRemoveN(i + 1)} disabled={p.disabled} style={S.rm} onClick={() => p.onChange(p.birds.filter((_, k) => k !== i))}>{T.birdRemoveWord}</button>}
            </div>
            <div style={S.grp}>
              <label style={S.lab} htmlFor={`e-price-${i}`}>{T.birdPriceWord}</label>
              <div style={{ position: 'relative' }}>
                <span aria-hidden style={{ position: 'absolute', left: 14, top: 0, bottom: 0, display: 'flex', alignItems: 'center', fontSize: 17, color: C.mut }}>&pound;</span>
                <input id={`e-price-${i}`} data-testid={`e-price-${i}`} type="number" min="0" step="0.5" inputMode="decimal" value={b.price} disabled={off}
                  style={fld(false, lock, { paddingLeft: 30 })} onChange={(e) => set(i, { price: e.target.value })} />
              </div>
            </div>
            <div style={S.r2}>
              <div style={S.grp}>
                <label style={S.lab} htmlFor={`e-until-${i}`}>{T.birdUntil}</label>
                <input id={`e-until-${i}`} data-testid={`e-until-${i}`} type="date" value={b.until} disabled={off} aria-invalid={!!problem}
                  style={fld(!!problem, lock, { padding: '0 8px', fontSize: 16 })} onChange={(e) => set(i, { until: e.target.value })} />
              </div>
              <div style={S.grp}>
                <label style={S.lab} htmlFor={`e-time-${i}`}>{T.birdTime}</label>
                <input id={`e-time-${i}`} data-testid={`e-time-${i}`} type="time" value={time} disabled={off} aria-invalid={!!problem}
                  style={fld(!!problem, lock, { padding: '0 8px', fontSize: 16 })} onChange={(e) => set(i, { time: e.target.value || WHOLE_DAY })} />
              </div>
            </div>
            {problem ? <p style={S.err} data-testid={`eb-err-${i}`}>{problem}</p>
              : lock ? <p style={S.hint}>{T.birdLive}</p>
              : time === WHOLE_DAY ? <p style={S.hint} data-testid={`eb-whole-${i}`}>{T.birdWholeDay(dayWords(b.until))}</p> : null}
            {birdLooksWrong(p.price, b) ? <p style={S.warn} data-testid={`eb-warn-${i}`}>{T.birdWarnOne(main)}</p> : null}
          </div>
        );
      })}
      {p.birds.length ? null : <p style={S.hint} data-testid="eb-hint">{T.oneFixedBird(main)}</p>}
      <button type="button" data-testid="eb-add" disabled={p.disabled || p.birds.length >= MAX_STEPS}
        style={{ ...S.btn, opacity: p.disabled || p.birds.length >= MAX_STEPS ? 0.5 : 1 }}
        onClick={() => p.onChange([...p.birds, { price: String(Math.max(1, (Number(p.price) || 3) - 2)), until: '', time: WHOLE_DAY }])}>{T.birdAdd}</button>
      {p.birds.length >= MAX_STEPS ? <p style={S.hint}>{T.birdMax}</p> : null}
      <Ladder price={p.price} birds={p.birds} />
      {p.oneOff ? null : <p style={S.hint} data-testid="eb-same">{T.birdSameDate}</p>}
    </div>
  );
}
