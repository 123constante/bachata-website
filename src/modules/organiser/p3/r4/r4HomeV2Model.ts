import { shortDate } from '@/modules/organiser/home/homeView';
/** Organiser Home v2 (flag organiserHomeV2): one card, one button, the next 3 nights. Pure; tickets only, no money. */
export interface V2Night {
  seriesId: string;
  /** The night's own occurrence (the door read key); null when the payload has none. */
  occurrenceId: string | null;
  name: string;
  /** 'YYYY-MM-DD'. */
  date: string;
  /** Start phrase ('9pm'), or null when the night has no time. */
  time: string | null;
  draft: boolean;
  link: string | null;
  /** Tickets sold for the night (the same read the Tickets tab uses); null = no read. */
  sold: number | null;
}
export interface V2Last { seriesId: string; name: string; cameIn: number | null; sold: number | null }
export interface V2Input {
  clock: 'before' | 'night' | 'after';
  today: string;
  /** Upcoming nights across all events, cancelled already dropped. */
  nights: readonly V2Night[];
  last: V2Last | null;
  /** 'off' = Stripe not connected; 'unknown' = not read yet or the read failed (treated as on). */
  sales: 'on' | 'off' | 'unknown';
  canPayouts: boolean;
  orgId: string | null;
  /** The organiser has at least one finished night (the Events tab's Past nights). Optional: absent = none. */
  hadPast?: boolean;
}
export type V2Face = 'none' | 'saleoff' | 'selling' | 'tonight' | 'after';
export type V2Kind = 'add' | 'payouts' | 'share' | 'door';
export interface V2Row { key: string; seriesId: string; date: string; day: string; name: string; sold: string | null; tag: string | null }
export interface V2Model {
  face: V2Face;
  card: {
    kicker: string | null;
    title: string | null;
    big: string | null;
    label: string | null;
    sub: string | null;
    button: { label: string; kind: V2Kind; disabled: boolean; reason: string | null };
    /** The night the button acts on (share / door). */
    seriesId: string | null;
  };
  rows: V2Row[];
  empty: string | null;
}

export const V2_COPY = {
  listTitle: 'Next 3 nights',
  empty: 'No nights yet.',
  emptyNext: 'No nights coming up.',
  salesOffTag: 'Sales off',
  noLink: 'This night has no public link yet.',
  draft: 'Publish this night to share it.',
  draftDoor: 'Publish this night first.',
} as const;

const num = (n: number | null) => (n === null ? null : String(n));

export function r4HomeV2Of(i: V2Input): V2Model {
  const upcoming = i.nights.filter((n) => n.date >= i.today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const salesOff = i.sales === 'off';
  const hero = salesOff && i.canPayouts;
  // Sales off and the role cannot set up payouts: no numbers anywhere (they could not act on them).
  const hideNumbers = salesOff && !i.canPayouts;
  const rows: V2Row[] = upcoming.filter((n) => !n.draft).slice(0, 3).map((n) => ({
    key: `${n.seriesId}:${n.occurrenceId ?? n.date}`, seriesId: n.seriesId, date: n.date, day: shortDate(n.date, i.today), name: n.name,
    sold: salesOff || n.sold === null ? null : `${n.sold} sold`,
    tag: hero ? V2_COPY.salesOffTag : null,
  }));
  const focus = upcoming[0] ?? null;
  const addBtn = (label: string) => ({ label, kind: 'add' as const, disabled: false, reason: null });
  const base = { kicker: null, title: null, big: null, label: null, sub: null, seriesId: null };

  if (!focus && !(i.clock === 'after' && i.last)) {
    const ran = !!i.hadPast || i.nights.some((n) => n.date < i.today);
    return { face: 'none', rows: [], empty: ran ? V2_COPY.emptyNext : V2_COPY.empty, card: { ...base, title: ran ? 'Add your next night' : 'Add your first night', sub: 'It takes about two minutes.', button: addBtn('Add a night') } };
  }
  if (hero) {
    return { face: 'saleoff', rows, empty: null, card: { ...base, title: 'Turn on ticket sales', sub: 'People can\u2019t buy tickets for your nights yet.', button: { label: 'Turn on ticket sales', kind: 'payouts', disabled: false, reason: null } } };
  }
  if (i.clock === 'after' && i.last) {
    const l = i.last;
    const sold = l.sold === null || hideNumbers ? null : `${l.sold} ${l.sold === 1 ? 'ticket' : 'tickets'} sold.`;
    const share = focus
      ? { label: 'Share your next night', kind: 'share' as const, disabled: focus.draft || !focus.link, reason: focus.draft ? V2_COPY.draft : !focus.link ? V2_COPY.noLink : null }
      : addBtn('Add your next night');
    return { face: 'after', rows, empty: rows.length ? null : V2_COPY.emptyNext, card: { ...base, kicker: `Last night \u00b7 ${l.name}`, big: hideNumbers ? null : num(l.cameIn), label: hideNumbers || l.cameIn === null ? null : 'came in', sub: sold, button: share, seriesId: focus?.seriesId ?? null } };
  }
  const n = focus!;
  const big = hideNumbers ? null : num(n.sold);
  if (i.clock === 'night') {
    return { face: 'tonight', rows, empty: null, card: { ...base, kicker: `Tonight \u00b7 ${n.name}`, big, label: big === null ? null : 'tickets sold', sub: n.time ? `Doors open at ${n.time}.` : null, button: { label: 'Open door scanner', kind: 'door', disabled: n.draft, reason: n.draft ? V2_COPY.draftDoor : null }, seriesId: n.seriesId } };
  }
  const blocked = n.draft ? V2_COPY.draft : !n.link ? V2_COPY.noLink : null;
  return { face: 'selling', rows, empty: null, card: { ...base, kicker: `${n.name} \u00b7 ${shortDate(n.date, i.today)}`, big, label: big === null ? null : 'tickets sold', button: { label: 'Share this night', kind: 'share', disabled: !!blocked, reason: blocked }, seriesId: n.seriesId } };
}
