import { shortDate } from '@/modules/organiser/home/homeView';
import { L } from '../model';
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
  /** The page has a ticket with a price (usePaidTicket). Not true (none, loading, failed) = no set-up card. */
  paidTicket?: boolean;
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

/** Design 2 Home (specs 07-27): the hero and the More row. Wording uses "event" (TASTE 2026-12-08). */
export const D2_COPY = {
  welcome: 'Welcome', firstBig: 'Add your first event', nextBig: 'Add your next event', addSub: 'It takes about two minutes.', add: 'Add an event',
  viewerEmptyBig: 'No events coming up', viewerEmptySub: 'The page owner adds events.',
  nextEvent: 'Next event', share: 'Share this event', allEvents: 'All events',
  doorBig: 'Scan tickets at the door', door: 'Open door mode', whoIsIn: 'See who is in',
  lastNight: 'last night', afterBig: 'Send the next one to your group chats', afterShare: 'Share your next event', afterAdd: 'Add your next event',
  liveBig: 'Put it live to sell tickets', liveSub: 'Dancers can\u2019t see it yet.', live: 'Put it live', coverSub: 'Add a cover photo first.', cover: 'Add a cover photo',
  salesOffBig: 'Turn on ticket sales', salesOffSub: 'People can\u2019t buy tickets for your events yet.', salesOff: 'Set up payouts',
  more: 'More: drafts, events, your profile', drafts: 'Drafts', draftMeta: 'Draft', untitled: 'Untitled event', delete: 'Delete', ownerOnly: 'Only the owner can delete a draft.',
  comingUp: 'Coming up', noneComingUp: 'No events coming up.', profile: 'Your profile', profileMeta: 'Finish your profile', finish: 'Finish', newEvent: '+ New event',
} as const;

const num = (n: number | null) => (n === null ? null : String(n));

/** Two events on one date: date, then name, then series id (stable). */
export const byDateThenName = (a: { date: string; name: string; seriesId: string }, b: { date: string; name: string; seriesId: string }): number =>
  a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.name !== b.name ? a.name.localeCompare(b.name) : a.seriesId < b.seriesId ? -1 : a.seriesId > b.seriesId ? 1 : 0;

export function r4HomeV2Of(i: V2Input): V2Model {
  const upcoming = i.nights.filter((n) => n.date >= i.today).sort(byDateThenName);
  const salesOff = i.sales === 'off';
  // Owner rule 2026-12-25: nothing to be paid for yet, so no "Set up payouts" until a paid ticket exists.
  const hero = salesOff && i.canPayouts && i.paidTicket === true;
  // Sales off: no numbers anywhere (nobody can buy).
  const hideNumbers = salesOff;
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

/** S2.5b (switch organiserDraftV2): one Home Drafts row. `name` '' = no name yet. */
export interface V2Draft {
  seriesId: string;
  name: string;
  /** The draft's next scheduled date ('YYYY-MM-DD'), or null (no date, or only past dates). */
  date: string | null;
  /** Owner of a page that runs it (the S2.5a fact); null = not known (no home read). */
  owner: boolean | null;
}
interface DraftRowIn { id: string; name: string; lifecycle: string; next: { date: string } | null }
interface DraftHomeIn { organisers: ReadonlyArray<{ role: string; series: ReadonlyArray<{ id: string; name?: string | null; created_at?: string | null; updated_at?: string | null }> }> }

/**
 * The Home Drafts box: lifecycle 'draft' only (pending_review and rejected are not drafts), newest
 * edited first (home_v1 updated_at, else created_at), at most 3 shown, `total` = all of them.
 * Owner fact = R4EventsV2 (S2.5a): owner of ANY page in the home read that lists the event.
 */
export function draftsOf(rows: readonly DraftRowIn[], home: DraftHomeIn | null | undefined): { shown: V2Draft[]; total: number } {
  const src = (id: string) => home?.organisers.flatMap((o) => o.series).find((s) => s.id === id);
  const owned = new Set((home?.organisers ?? []).filter((o) => o.role === 'owner').flatMap((o) => o.series.map((s) => s.id)));
  const all = rows.filter((r) => r.lifecycle === 'draft').map((r) => {
    const s = src(r.id);
    const t = Date.parse(String(s?.updated_at ?? s?.created_at ?? ''));
    return { edited: Number.isNaN(t) ? -Infinity : t, d: { seriesId: r.id, name: (s ? s.name ?? '' : r.name === L.noName ? '' : r.name).trim(), date: r.next?.date ?? null, owner: home ? owned.has(r.id) : null } };
  }).sort((a, b) => (a.edited > b.edited ? -1 : a.edited < b.edited ? 1 : a.d.seriesId < b.d.seriesId ? -1 : 1));
  return { shown: all.slice(0, 3).map((x) => x.d), total: all.length };
}
