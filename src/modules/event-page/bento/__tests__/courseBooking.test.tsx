// @vitest-environment jsdom
/**
 * Course booking: the rule table of courseBooking.ts, then the real BentoPage mounted over
 * server-shaped payloads (event_view_p5: `late_join`, tickets with a `kind`, `course` runs).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../../../../../tests/client/jsdomPolyfills';
import { BOOK_FIRST, courseBooking, courseBookingOf, JOIN_CLOSED, pounds, type CourseBookingInput } from '@/modules/event-page/bento/blocks/courseBooking';
import { parseEventPageSnapshot } from '@/modules/event-page/useEventPageQuery';

const rule = (p: Partial<CourseBookingInput> = {}) => courseBooking({
  coursePrice: 64, oneClassPrice: 10, late: 'upto', upTo: 3, upToDate: 'Tue 19 Jan',
  classCount: 8, nextClass: 1, hasLink: true, dropIn: false, ...p,
});
const LINK_BAR = { kind: 'link', label: 'BOOK WITH THE ORGANISER' };
const AS_TODAY = { kind: 'asToday' };

describe('courseBooking rules', () => {
  it('pounds: whole, pence, free', () => {
    expect([pounds(64), pounds(9.5), pounds(0)]).toEqual(['\u00a364', '\u00a39.50', 'Free']);
  });
  it('prices: both, one alone, none', () => {
    expect(rule().prices).toEqual([
      { amount: '\u00a364', label: 'Whole course', note: '8 classes' },
      { amount: '\u00a310', label: 'One class', note: 'Pay as you go' },
    ]);
    expect(rule({ coursePrice: null }).prices).toEqual([{ amount: '\u00a310', label: 'One class', note: null }]);
    expect(rule({ coursePrice: null, oneClassPrice: null }).prices).toEqual([]);
  });
  const FULL = 'Late joiners pay the full \u00a364.';
  const JOIN: Array<[string, Partial<CourseBookingInput>, boolean, string, string | null]> = [
    ['up to, not started', {}, true, 'You can join until class 3, Tue 19 Jan.', null],
    ['up to, no date for that class', { upToDate: null }, true, 'You can join until class 3.', null],
    ['up to, started', { nextClass: 2 }, true, 'Started, but you can still join until class 3, Tue 19 Jan.', FULL],
    ['up to, the closing class itself', { nextClass: 3 }, true, 'Last chance to join: class 3, Tue 19 Jan.', FULL],
    ['up to, after the closing class', { nextClass: 4 }, false, 'Joining closed after class 3.', 'You can still book one class.'],
    ['up to, after it, no one-class price', { nextClass: 4, oneClassPrice: null }, false, 'Joining closed after class 3.', null],
    ['up to past the last class = any time', { upTo: 9, nextClass: 8 }, true, 'Started, but you can still join at any class.', FULL],
    ['no, not started', { late: 'no' }, true, 'Book before the first class. You can\u2019t join after it starts.', null],
    ['no, started', { late: 'no', nextClass: 2 }, false, 'This course has started. It is closed to new joiners.', 'You can still book one class.'],
    ['any, not started', { late: 'any' }, true, 'You can join at any class.', null],
    ['any, started, free course', { late: 'any', nextClass: 5, coursePrice: 0 }, true, 'Started, but you can still join at any class.', null],
    ['drop-in never shows the late rule', { dropIn: true, late: 'no', nextClass: 4 }, true, 'You can drop in at any class.', null],
  ];
  it.each(JOIN)('joining line: %s', (_n, p, open, words, note) => {
    expect(rule(p).join).toEqual({ open, words, note });
  });
  it('no joining line: rule not typed, course over', () => {
    expect(rule({ late: 'unset' }).join).toBeNull();
    expect(rule({ nextClass: null }).join).toBeNull();
  });
  const BAR: Array<[string, Partial<CourseBookingInput>, unknown]> = [
    ['link, open', {}, LINK_BAR],
    ['link, on the closing class', { nextClass: 3 }, LINK_BAR],
    ['link, closed, one class sold', { nextClass: 4 }, { kind: 'link', label: 'BOOK ONE CLASS' }],
    ['link, closed, nothing to sell', { nextClass: 4, oneClassPrice: null }, { kind: 'words', words: JOIN_CLOSED }],
    ['no link', { hasLink: false }, { kind: 'words', words: BOOK_FIRST }],
    ['drop-in keeps its button when the late rule would close', { dropIn: true, late: 'no', nextClass: 4, oneClassPrice: null }, LINK_BAR],
    ['no link, drop-in', { hasLink: false, dropIn: true }, AS_TODAY],
    ['nothing typed', { coursePrice: null, oneClassPrice: null, late: 'unset' }, AS_TODAY],
    ['course over', { nextClass: null }, AS_TODAY],
  ];
  it.each(BAR)('bar: %s', (_n, p, bar) => {
    expect(rule(p).bar).toEqual(bar);
  });
});

// ---- server-shaped payloads ----
const SID = '4ec7a3d5-02bb-4e80-9439-9db4766b00b2';
const LINK = 'https://book.example.test/course';
const COURSE = { id: 'c1', kind: 'course', name: 'Anything', price: 64, currency: 'GBP' };
const ONE = { kind: 'one_class', name: 'Course', price: '10' }; // no id, a misleading name: kind decides
const lineup = { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] };
type Opts = { done?: number; cancelled?: number[]; tickets?: unknown[]; late?: unknown; link?: string | null; signup?: string | null; lifecycle?: string; finished?: boolean; shown?: number; runs?: number[]; format?: string };
const payload = ({ done = 0, cancelled = [], tickets = [COURSE, ONE], late = { rule: 'upto', up_to: 3 }, link = LINK, signup = 'sign_up_first', lifecycle = 'live', finished = false, shown, runs, format = 'course' }: Opts = {}) => {
  const occurrences = Array.from({ length: 8 }, (_, i) => {
    // Tuesdays: past ones in January 2020, the rest in January to March 2099.
    const date = new Date(Date.UTC(i < done ? 2020 : 2099, 0, (i < done ? 7 : 6) + i * 7)).toISOString().slice(0, 10);
    return { occurrence_id: `occ-${i + 1}`, starts_at: `${date}T20:00:00+00:00`, ends_at: `${date}T21:30:00+00:00`, local_date: date, timezone: 'Europe/London', is_cancelled: cancelled.includes(i + 1), is_past: i < done, is_live: false, is_upcoming: i >= done, block_no: null, lineup };
  });
  const effective = occurrences[(shown ?? Math.min(done + 1, 8)) - 1];
  return {
    event_id: SID, occurrence_id: effective.occurrence_id,
    event: { name: 'Beginners Course', description: 'x', format, type: format, lifecycle_status: lifecycle, is_published: true, signup_rule: signup, late_join: late, meta_data_public: { tickets }, actions: { ticket_url: link }, photo_urls: [], video_urls: [], music_styles: [], payment_methods: ['door'] },
    course: { finished, classes: occurrences.map((o, i) => ({ occurrence_id: o.occurrence_id, date: o.local_date, run_no: runs?.[i] ?? 1, is_extra: false })) },
    location_default: {}, attendance: { going_count: 0, interested_count: 0, preview: [] }, organisers: [], occurrences, occurrence_effective: effective,
  };
};
const view = (o: Opts = {}, live = false) => {
  const snapshot = parseEventPageSnapshot(payload(o))!;
  return courseBookingOf(snapshot, { hasLink: !!snapshot.event.actions.ticketUrl, ownTicketsLive: live });
};

describe('courseBookingOf: server payload to page words', () => {
  it('reads prices by kind (number or text, id or not) and the date of the closing class', () => {
    expect(view().prices.map((p) => [p.label, p.amount])).toEqual([['Whole course', '\u00a364'], ['One class', '\u00a310']]);
    expect(view().join?.words).toBe('You can join until class 3, Tue 20 Jan.');
  });
  it('a cancelled class is not counted and moves the closing date on', () => {
    const v = view({ cancelled: [2] });
    expect(v.prices[0].note).toBe('7 classes');
    expect(v.join?.words).toBe('You can join until class 3, Tue 27 Jan.');
  });
  it('counts only the current run', () => {
    const v = view({ done: 4, runs: [1, 1, 1, 1, 2, 2, 2, 2] });
    expect(v.prices[0].note).toBe('4 classes');
    expect(v.join?.words).toMatch(/^You can join until class 3, /);
  });
  it.each([null, undefined, 'no', {}, { rule: 'maybe' }, { rule: 'upto' }, { rule: 'upto', up_to: 0 }, { rule: 'upto', up_to: '3' }])('late rule %j is never guessed', (late) => {
    expect(view({ late: late ?? null }).join).toBeNull();
  });
  it.each([null, '', '  ', 'sixty', -5, undefined])('price %j shows nothing, never \u00a30', (price) => {
    expect(view({ tickets: [{ ...COURSE, price }], late: null })).toEqual({ prices: [], join: null, bar: AS_TODAY });
  });
  it('ordinary ticket rows are not course prices', () => {
    expect(view({ tickets: [{ id: 'a', name: 'course', price: '20', currency: 'GBP' }], late: null }).prices).toEqual([]);
  });
  it('our own tickets on sale: no typed prices, the late rule stays', () => {
    expect(view({}, true).prices).toEqual([]);
    expect(view({}, true).join?.words).toMatch(/^You can join until/);
  });
  it('finished on the server: nothing', () => {
    expect(view({ finished: true })).toMatchObject({ join: null, bar: AS_TODAY });
  });
});

// ---- the real page ----
const h = vi.hoisted(() => {
  const state = { payload: null as unknown };
  const chain = (): unknown => new Proxy(function () {}, {
    get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : chain()),
    apply: () => chain(),
  });
  const rpc = async (name: string) => {
    if (name === 'resolve_public_event_ref_v1') return { data: { id: '4ec7a3d5-02bb-4e80-9439-9db4766b00b2', slug: 'course' }, error: null };
    return { data: name === 'event_view_p5' ? state.payload : null, error: null };
  };
  const client = new Proxy({ rpc } as Record<string | symbol, unknown>, { get: (t, p) => (p === 'then' ? undefined : p in t ? t[p] : chain()) });
  return { client, state, flagState: { publicTicketing: false }, fetchTypes: vi.fn(async (): Promise<unknown[]> => []) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: h.client }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.client }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: null, session: null, loading: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, p) => (p === 'publicTicketing' ? h.flagState.publicTicketing : t[p as keyof typeof t]) }) };
});
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({ ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()), fetchPublicTicketTypes: h.fetchTypes }));

import EventPage from '@/pages/EventPage';
import { CityProvider } from '@/contexts/CityContext';

const mount = async (o: Opts = {}, inSite = false) => {
  const p = payload(o);
  h.state.payload = p;
  h.flagState.publicTicketing = inSite;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/event/course']}>
        <CityProvider><Routes><Route path="/event/:id" element={<EventPage occurrenceId={p.occurrence_id} />} /></Routes></CityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findAllByText('Beginners Course', {}, { timeout: 3000 });
  await new Promise((r) => setTimeout(r, 80));
};
const primary = () => document.querySelector<HTMLAnchorElement>('[data-primary="true"]');
const payBar = () => screen.queryByTestId('pay-bar')?.textContent ?? null;
const facts = () => [screen.queryByTestId('course-prices'), screen.queryByTestId('course-join')];
const offers = () => [...document.querySelectorAll('script[type="application/ld+json"]')]
  .map((s) => JSON.parse(s.textContent ?? '{}')).find((n) => n['@type'] === 'Event')?.offers;

describe('the course page', () => {
  beforeEach(() => { h.fetchTypes.mockReset(); h.fetchTypes.mockResolvedValue([]); });
  afterEach(cleanup);

  it('open: price boxes, joining line, the link button and the course price offer', async () => {
    await mount();
    expect(facts()[0]?.textContent).toBe('\u00a364Whole course8 classes\u00a310One classPay as you go');
    expect(facts()[1]?.textContent).toBe('You can join until class 3, Tue 20 Jan.');
    expect([primary()?.textContent, primary()?.href, primary()?.target]).toEqual(['BOOK WITH THE ORGANISER', LINK, '_blank']);
    expect(offers()).toEqual([{ '@type': 'Offer', url: LINK, name: 'Whole course', price: '64', priceCurrency: 'GBP' }]);
  });
  it('closed with a one-class price: BOOK ONE CLASS, the course is not offered', async () => {
    await mount({ done: 3 });
    expect([primary()?.textContent, primary()?.href]).toEqual(['BOOK ONE CLASS', LINK]);
    expect(offers()).toEqual([{ '@type': 'Offer', url: LINK }]);
    expect(document.body.textContent).not.toContain('Ask the organiser if you can still join');
  });
  it('closed, no one-class price: words, no tap, no offer', async () => {
    await mount({ done: 3, tickets: [COURSE] });
    expect([primary(), payBar(), offers()]).toEqual([null, JOIN_CLOSED, undefined]);
  });
  it.each([false, true])('no link: book first, never "at the door" (in-site ticketing %s)', async (inSite) => {
    await mount({ link: null, tickets: [], late: null, signup: null }, inSite);
    await waitFor(() => expect(payBar()).toBe(BOOK_FIRST));
    expect(document.body.textContent).not.toContain('at the door');
  });
  it('nothing typed: today\u2019s page', async () => {
    await mount({ done: 2, tickets: [], late: null });
    expect(facts()).toEqual([null, null]);
    expect(primary()?.textContent).toBe('TICKETS');
    expect(document.body.textContent).toContain('This course has started. Ask the organiser if you can still join.');
  });
  it('our own tickets on sale win over the typed price and bar', async () => {
    h.fetchTypes.mockResolvedValue([{ id: 't1', name: 'Entry', price_minor: 1200, currency: 'GBP', on_sale: true, sold_out: false, state: 'on_sale', remaining: 5 }]);
    await mount({}, true);
    expect(await screen.findByTestId('buy-in-site', {}, { timeout: 3000 })).toBeTruthy();
    await waitFor(() => expect(facts()[0]).toBeNull());
    expect(document.body.textContent).not.toContain('BOOK WITH THE ORGANISER');
    expect(JSON.stringify(offers() ?? [])).not.toContain('Whole course');
  });
  it('another price on file: the course price is not offered twice', async () => {
    await mount({ tickets: [COURSE, { id: 'a', name: 'Pass', price: '20', currency: 'GBP' }] });
    expect(offers().map((o: { name: string }) => o.name)).toEqual(['Pass']);
  });
  it.each<[string, Opts]>([
    ['past date', { done: 1, shown: 1 }],
    ['cancelled date', { cancelled: [1], shown: 1 }],
    ['paused', { lifecycle: 'paused' }],
    ['finished', { done: 8, finished: true }],
  ])('%s: no bar', async (_n, o) => {
    await mount(o);
    expect([primary(), payBar()]).toEqual([null, null]);
  });
  it('finished: no price', async () => {
    await mount({ done: 8, finished: true });
    expect(facts()).toEqual([null, null]);
  });
  it('not a course: typed kinds are ignored', async () => {
    await mount({ format: 'recurring' });
    expect(facts()).toEqual([null, null]);
    expect(primary()?.textContent).toBe('TICKETS');
  });
});
