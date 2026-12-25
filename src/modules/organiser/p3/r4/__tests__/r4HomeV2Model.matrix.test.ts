import { describe, expect, it } from 'vitest';
import { r4HomeV2Of, type V2Input, type V2Night } from '../r4HomeV2Model';

const N = (o: Partial<V2Night> = {}): V2Night => ({ seriesId: 's1', name: 'Friday Social', date: '2026-12-04', time: '9pm', draft: false, link: 'https://x/e/1', sold: 12, occurrenceId: 'oc1', ...o });
const IN = (o: Partial<V2Input> = {}): V2Input => ({ clock: 'before', today: '2026-12-01', nights: [N()], last: null, sales: 'on', canPayouts: true, orgId: 'o1', ...o });

describe('r4HomeV2Of faces', () => {
  it('no nights', () => {
    const m = r4HomeV2Of(IN({ nights: [] }));
    expect(m.face).toBe('none');
    expect(m.card.title).toBe('Add your first night');
    expect(m.card.sub).toBe('It takes about two minutes.');
    expect(m.card.button).toMatchObject({ label: 'Add a night', kind: 'add' });
    expect(m.empty).toBe('No nights yet.');
  });
  it('only a past night, older than the after window: next-night copy', () => {
    const m = r4HomeV2Of(IN({ nights: [], hadPast: true }));
    expect(m.face).toBe('none');
    expect(m.card.title).toBe('Add your next night');
    expect(m.card.sub).toBe('It takes about two minutes.');
    expect(m.card.button).toMatchObject({ label: 'Add a night', kind: 'add' });
    expect(m.empty).toBe('No nights coming up.');
  });
  it('a past night in nights counts as a past night too', () => {
    const m = r4HomeV2Of(IN({ nights: [N({ date: '2026-11-01' })] }));
    expect(m.card.title).toBe('Add your next night');
    expect(m.empty).toBe('No nights coming up.');
  });
  it('only a draft: still the first-night copy', () => {
    const m = r4HomeV2Of(IN({ nights: [], hadPast: false }));
    expect(m.card.title).toBe('Add your first night');
    expect(m.empty).toBe('No nights yet.');
  });
  it('past nights plus clock night or after: faces unchanged', () => {
    expect(r4HomeV2Of(IN({ clock: 'night', nights: [N({ date: '2026-12-01' })], hadPast: true })).face).toBe('tonight');
    const a = r4HomeV2Of(IN({ clock: 'after', nights: [], hadPast: true, last: { seriesId: 's1', name: 'X', cameIn: 5, sold: 6 } }));
    expect(a.face).toBe('after');
    expect(a.card.button.label).toBe('Add your next night');
    expect(a.empty).toBe('No nights coming up.');
  });
  it.each([[false], [undefined]])('sales off, paid ticket %s: no set-up card, the next event, no numbers', (paidTicket) => {
    const m = r4HomeV2Of(IN({ sales: 'off', paidTicket, nights: [N({ sold: 4 })] }));
    expect(m.face).toBe('selling');
    expect(m.card.button.kind).toBe('share');
    expect(m.card.big).toBeNull();
    expect(m.rows[0].tag).toBeNull();
    expect(m.rows[0].sold).toBeNull();
  });
  it('sales off with a paid ticket: hero comes first, owner only, tags every row', () => {
    const m = r4HomeV2Of(IN({ sales: 'off', paidTicket: true }));
    expect(m.face).toBe('saleoff');
    expect(m.card.title).toBe('Turn on ticket sales');
    expect(m.card.sub).toBe('People can’t buy tickets for your nights yet.');
    expect(m.card.button).toMatchObject({ label: 'Turn on ticket sales', kind: 'payouts' });
    expect(m.rows[0].tag).toBe('Sales off');
    expect(m.rows[0].sold).toBeNull();
  });
  it('sales off, role cannot set up payouts: selling face, no numbers', () => {
    const m = r4HomeV2Of(IN({ sales: 'off', canPayouts: false }));
    expect(m.face).toBe('selling');
    expect(m.card.big).toBeNull();
    expect(m.rows[0].tag).toBeNull();
    expect(m.rows[0].sold).toBeNull();
  });
  it('selling', () => {
    const m = r4HomeV2Of(IN());
    expect(m.face).toBe('selling');
    expect(m.card.kicker).toBe('Friday Social · Friday 4 December');
    expect(m.card.big).toBe('12');
    expect(m.card.label).toBe('tickets sold');
    expect(m.card.button).toMatchObject({ label: 'Share this night', kind: 'share', disabled: false });
  });
  it('selling: draft or no link disables share with a reason; failed read never blanks the card', () => {
    const d = r4HomeV2Of(IN({ nights: [N({ draft: true, sold: null })] }));
    expect(d.card.button.disabled).toBe(true);
    expect(d.card.button.reason).toBeTruthy();
    expect(d.card.big).toBeNull();
    expect(d.card.button.label).toBe('Share this night');
    expect(r4HomeV2Of(IN({ nights: [N({ link: null })] })).card.button.disabled).toBe(true);
  });
  it('0 sold shows 0, failed read shows nothing', () => {
    expect(r4HomeV2Of(IN({ nights: [N({ sold: 0 })] })).card.big).toBe('0');
    expect(r4HomeV2Of(IN({ nights: [N({ sold: 0 })] })).rows[0].sold).toBe('0 sold');
    expect(r4HomeV2Of(IN({ nights: [N({ sold: null })] })).rows[0].sold).toBeNull();
  });
  it('tonight', () => {
    const m = r4HomeV2Of(IN({ clock: 'night', nights: [N({ date: '2026-12-01' })] }));
    expect(m.face).toBe('tonight');
    expect(m.card.kicker).toBe('Tonight · Friday Social');
    expect(m.card.sub).toBe('Doors open at 9pm.');
    expect(m.card.button).toMatchObject({ label: 'Open door scanner', kind: 'door' });
    expect(r4HomeV2Of(IN({ clock: 'night', nights: [N({ time: null })] })).card.sub).toBeNull();
  });
  it('day after', () => {
    const last = { seriesId: 's0', name: 'Thu Night', cameIn: 40, sold: 55 };
    const m = r4HomeV2Of(IN({ clock: 'after', last }));
    expect(m.face).toBe('after');
    expect(m.card.kicker).toBe('Last night · Thu Night');
    expect(m.card.big).toBe('40');
    expect(m.card.label).toBe('came in');
    expect(m.card.sub).toBe('55 tickets sold.');
    expect(m.card.button).toMatchObject({ label: 'Share your next night', kind: 'share' });
    const none = r4HomeV2Of(IN({ clock: 'after', last: { ...last, sold: null, cameIn: null }, nights: [] }));
    expect(none.card.sub).toBeNull();
    expect(none.card.big).toBeNull();
    expect(none.card.button).toMatchObject({ label: 'Add your next night', kind: 'add' });
  });
});

describe('r4HomeV2Of list', () => {
  const many = ['2026-12-09', '2026-12-04', '2026-12-20', '2026-12-06', '2026-12-05'].map((date, i) => N({ seriesId: `s${i}`, name: `E${i}`, date, sold: i }));
  it('soonest first, max 3', () => {
    const m = r4HomeV2Of(IN({ nights: many }));
    expect(m.rows.map((r) => r.date)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06']);
    expect(m.rows[0]).toMatchObject({ day: 'Friday 4 December', name: 'E1', sold: '1 sold' });
  });
  it('past and draft nights never listed', () => {
    const m = r4HomeV2Of(IN({ nights: [N({ date: '2026-11-30' }), N({ draft: true, date: '2026-12-02' }), N({ date: '2026-12-03', seriesId: 'ok' })] }));
    expect(m.rows.map((r) => r.key)).toEqual(['ok:oc1']);
  });
  it('count uses the same number as the card (shared fixture)', () => {
    const n = N({ sold: 37 });
    const m = r4HomeV2Of(IN({ nights: [n] }));
    expect(m.card.big).toBe('37');
    expect(m.rows[0].sold).toBe('37 sold');
  });
  it('no money anywhere', () => {
    expect(JSON.stringify(r4HomeV2Of(IN()))).not.toMatch(/£|money|paid out/i);
  });
  it('weekly series: 1 event with 5 dates gives 3 rows with unique keys', () => {
    const dates = ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01'];
    const nights = dates.map((date, i) => N({ seriesId: 'wk', occurrenceId: `oc${i}`, date, sold: i }));
    const m = r4HomeV2Of(IN({ nights }));
    expect(m.rows.map((r) => r.date)).toEqual(dates.slice(0, 3));
    expect(new Set(m.rows.map((r) => r.key)).size).toBe(3);
    expect(m.rows.every((r) => r.seriesId === 'wk')).toBe(true);
  });
  it('tonight with a draft night: door scanner disabled with a reason', () => {
    const m = r4HomeV2Of(IN({ clock: 'night', nights: [N({ date: '2026-12-01', draft: true })] }));
    expect(m.card.button).toMatchObject({ kind: 'door', disabled: true, reason: 'Publish this night first.' });
  });
  it('no raw non-ASCII punctuation in the model source', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(new URL('../r4HomeV2Model.ts', import.meta.url), 'utf8');
    expect(/[\u2018\u2019\u201c\u201d\u00b7\u2013\u2014]/.test(src)).toBe(false);
  });
});
