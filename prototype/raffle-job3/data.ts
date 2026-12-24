// Made-up data only for the raffle job 3 drawing. No real people or numbers.
import { parseRead } from '@/modules/organiser/p3/events/raffle/raffleModel';

export const SERIES = 'drawing-series';
export const PARTY = 'Made-up Bachata Fridays';

const night = (date: string, over: Record<string, unknown> = {}) => ({ occurrence_id: `o-${date}`, date, chip: 'open', raffle_on: true, entries_count: 0, can_set: true, ...over });
const off = (date: string) => night(date, { chip: 'closed', raffle_on: false });
const won = (date: string, names: string[], chip: string, came: string | null = null) =>
  night(date, { chip, locked: chip === 'locked', can_set: false, winners: names.map((first_name, i) => ({ first_name, win_id: `w-${date}-${i}`, came, scanned: false })), winner: { first_name: names[0] } });

export const read = (nights: object[], over: Record<string, unknown> = {}) => {
  const r = parseRead({ ok: true, series_id: SERIES, can_edit: true, role: 'owner', series_raffle_enabled: true, nights, ...over });
  return r;
};

const WEEKS = ['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05', '2027-02-12', '2027-02-19', '2027-02-26', '2027-03-05', '2027-03-12'];

export const LISTS = {
  none: [] as object[],
  one: [night(WEEKS[0])],
  many: [off(WEEKS[0]), won(WEEKS[1], ['Ana', 'Ben', 'Cleo'], 'drawn'), ...WEEKS.slice(2).map((d) => night(d))],
  cancelled: [night(WEEKS[0]), night(WEEKS[1], { chip: 'cancelled', raffle_on: false, can_set: false }), night(WEEKS[2])],
};

export const WAITING = [night(WEEKS[0], { entries_count: 12 }), night(WEEKS[1], { entries_count: 12 }), night(WEEKS[2], { entries_count: 12 })];
export const LOCKED_WINNER = [won(WEEKS[0], ['Ana'], 'locked'), night(WEEKS[1], { entries_count: 12 })];
export const EMPTY_NIGHTS = [night(WEEKS[0]), night(WEEKS[1])];
export const HAND_SET = [WEEKS[1], WEEKS[2]];

export const PAST_DATE = '2026-12-18';
export const PAST_OCC = `o-${PAST_DATE}`;
export const pastNights = (came: string | null) => [won(PAST_DATE, ['Ana'], 'past', came)];

export const BOARD = { poolCount: 40, entriesEver: 120, winnersEver: 9, nights: [] };
