// @vitest-environment jsdom
/**
 * Weekend poster (flag `weekendPoster`) on /bachata-this-weekend-london.
 *
 * Renders the REAL page component (BachataWeekend) to a string for both flag
 * states. Only the data edges are mocked: GlobalLayout (site chrome, not under
 * test), the London-today hook and the landing-events hook (fixture rows in the
 * prod shape: Fri 11 - Sun 13 Dec 2026, 7 rows, first three with webp flyers).
 * jsdom (not node) so the same file can run a hydrateRoot pass for the
 * broken-flyer fallback; nothing in this tree branches on `window`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act } from 'react-dom/test-utils';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';

const h = vi.hoisted(() => ({ on: false, today: '2026-12-10', rows: [] as unknown[] }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...real,
    flags: new Proxy(real.flags, { get: (t, k) => (k === 'weekendPoster' ? h.on : Reflect.get(t, k)) }),
  };
});
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children }: { children: ReactNode }) => <main data-layout="">{children}</main>,
}));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => h.today }));
vi.mock('@/lib/seoLandingEvents', async (orig) => ({
  ...(await orig<typeof import('@/lib/seoLandingEvents')>()),
  useSeoLandingEvents: () => ({ data: h.rows }),
}));

import BachataWeekend from '@/pages/seo/BachataWeekend';
import BachataWeekendPoster from '@/pages/seo/BachataWeekendPoster';
import { WEEKEND_FAQS } from '@/pages/seo/weekendFaq';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LONG = 'Bachata Sensual Christmas Marathon Weekender Opening Night Social!!'; // 60+ chars
const ev = (id: string, day: string, hm: string, name: string, extra: Record<string, unknown> = {}) =>
  ({
    event_id: id, slug: null, name, instance_date: day, occurrence_starts_at: `${day} ${hm}:00+00`,
    location: 'BPM Dance Studios', cover_image_url: null, is_cancelled: false, ...extra,
  }) as unknown as CalendarEventRow;
const fly = (n: number) => ({ cover_image_url: `https://img.test/flyer-${n}.webp` });
const PROD_SHAPE = [
  ev('a1', '2026-12-11', '19:00', 'Unidos Flow', fly(1)),
  ev('a2', '2026-12-11', '19:30', LONG, fly(2)),
  ev('a3', '2026-12-12', '14:30', 'Daytime Bachata Social', fly(3)),
  ev('a4', '2026-12-12', '19:00', 'Bachateame', { location: null }),
  ev('a5', '2026-12-12', '19:30', 'Bachata on Saturday'),
  ev('a6', '2026-12-13', '17:00', 'Ladies Team'),
  ev('a7', '2026-12-13', '18:30', 'Musketeers', fly(7)), // 4th flyer: never shown (cap 3)
];

const page = () => (
  <MemoryRouter initialEntries={['/bachata-this-weekend-london']}>
    <BachataWeekend />
  </MemoryRouter>
);
const render = (on: boolean, today: string, rows: CalendarEventRow[]) => {
  h.on = on; h.today = today; h.rows = rows;
  return renderToString(page());
};
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
const text = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const barAnchors = (html: string) => text(html).querySelectorAll('nav[aria-label="Jump to a day"] a[href^="#"]').length;

describe('flag OFF: today’s page, unchanged', () => {
  it('old markup, no poster', () => {
    const html = render(false, '2026-12-10', PROD_SHAPE);
    expect(html).toContain('Other nights');
    expect(html).not.toContain('class="wkp"');
    expect(html).not.toContain('FAQPage');
    const d = text(html);
    expect(d.querySelectorAll('h1')).toHaveLength(1);
    expect(d.querySelector('h1')!.textContent!.trim()).toBe('Bachata this weekend in London');
    expect(count(html, /"@type":"ItemList"/g)).toBe(1);
  });
});

describe('flag ON: poster, prod weekend shape (Thu 10 Dec)', () => {
  const html = (() => render(true, '2026-12-10', PROD_SHAPE))();
  const d = text(html);
  it('one h1 reading exactly the page title', () => {
    expect(d.querySelectorAll('h1')).toHaveLength(1);
    expect(d.querySelector('h1')!.textContent).toBe('Bachata this weekend in London');
  });
  it('three day headings, exact text', () => {
    expect([...d.querySelectorAll('section.day h2 .w')].map((x) => x.textContent))
      .toEqual(['Friday 11 Dec', 'Saturday 12 Dec', 'Sunday 13 Dec']);
    expect([...d.querySelectorAll('section.day h2')].map((x) => x.textContent!.replace(/^\d+/, '')))
      .toEqual(['Friday 11 Dec', 'Saturday 12 Dec', 'Sunday 13 Dec']);
  });
  it('kicker: range and total', () => {
    expect(d.querySelector('.kick')!.textContent).toBe('Fri 11 – Sun 13 Dec • 7 events');
  });
  it('exactly 3 flyers, the first three with a cover, in day order', () => {
    expect(count(html, /<img/g)).toBe(3);
    expect([...d.querySelectorAll('img')].map((i) => i.getAttribute('alt'))).toEqual(['Unidos Flow', LONG, 'Daytime Bachata Social']);
    for (const i of d.querySelectorAll('img')) {
      expect([i.getAttribute('width'), i.getAttribute('height'), i.getAttribute('loading')]).toEqual(['114', '142', 'lazy']);
    }
  });
  it('7 event links with time, name, See details; no-venue row has no venue line', () => {
    const rows = [...d.querySelectorAll('a.ev')];
    expect(rows).toHaveLength(7);
    expect(rows.map((r) => r.getAttribute('href'))).toEqual(PROD_SHAPE.map((e) => `/event/${e.event_id}`));
    expect(rows.every((r) => r.textContent!.includes('See details'))).toBe(true);
    expect(rows[3].querySelector('.venue')).toBeNull();
    expect(rows[0].querySelector('.venue')!.textContent).toBe('BPM Dance Studios');
    expect(rows[0].querySelector('.time')!.textContent).toBe('19:00');
    expect(rows[3].querySelector('.tile')!.textContent).toBe('19:00');
    expect(rows.map((r) => r.classList.contains('flip'))).toEqual([false, true, false, true, false, false, true]);
    expect(rows.map((r) => r.classList.contains('hasfly'))).toEqual([true, true, true, false, false, false, false]);
  });
  it('fix A: each row announces its time once (tile time hidden only while the flyer shows)', () => {
    const rows = [...d.querySelectorAll('a.ev')];
    const tileTime = (r: Element) => r.querySelector('.tile > span')!;
    // Flyer rows: tile copy hidden from screen readers, the .time block speaks.
    for (const r of rows.slice(0, 3)) {
      expect(tileTime(r).getAttribute('aria-hidden')).toBe('true');
      expect(r.querySelectorAll('.time')).toHaveLength(1);
      expect(r.querySelector('img')).not.toBeNull();
    }
    // No-flyer rows: the tile is the only visible time, so it must not be hidden.
    for (const r of rows.slice(3)) {
      expect(tileTime(r).hasAttribute('aria-hidden')).toBe(false);
      expect(r.classList.contains('hasfly')).toBe(false);
    }
    expect(html).not.toContain('aria-hidden="false"');
  });
  it('fix B: poster paragraphs carry their own size and line height', () => {
    const css = d.querySelector('style')!.textContent!;
    expect(css).toContain('.wkp .allnone{margin:30px 16px 10px;padding:20px 0;border-top:3px solid #fff;border-bottom:1px solid var(--line);font-size:15px;line-height:1.5;max-width:none;color:var(--txt)}');
    expect(css).toContain('.wkp .allnone>span:first-child{color:#ddd;font-size:17px}');
    expect(css).not.toContain('.wkp .allnone span{');
    expect(css).toContain('.wkp .none{color:var(--dim);font-size:15px;line-height:1.5;padding:14px 0 10px;margin:0}');
    expect(css).toContain('.wkp .faq p{margin:0 0 16px;color:#ccc;font-size:15px;line-height:1.5;max-width:34em}');
    expect(css).toMatch(/\.wkp \.kick\{[^}]*font-size:12px;line-height:1\.3;/);
  });
  it('day counts and bar labels', () => {
    expect([...d.querySelectorAll('.cnt')].map((x) => x.textContent)).toEqual(['2 events', '3 events', '2 events']);
    expect([...d.querySelectorAll('.days a')].map((a) => [a.getAttribute('href'), a.textContent]))
      .toEqual([['#fri', 'Fri 11 · 2'], ['#sat', 'Sat 12 · 3'], ['#sun', 'Sun 13 · 2']]);
    expect(barAnchors(html)).toBe(3);
    expect(['fri', 'sat', 'sun'].every((id) => d.querySelector(`section#${id}`))).toBe(true);
  });
  it('FAQ visible text and exactly one FAQPage; ItemList once', () => {
    for (const f of WEEKEND_FAQS) { expect(d.textContent).toContain(f.q); expect(d.textContent).toContain(f.a); }
    expect(d.querySelectorAll('.faq details')).toHaveLength(4);
    expect(d.querySelector('.faq details')!.hasAttribute('open')).toBe(true);
    expect(count(html, /"@type":"FAQPage"/g)).toBe(1);
    expect(count(html, /"@type":"ItemList"/g)).toBe(1);
  });
  it('Not this weekend? links and footer', () => {
    expect([...d.querySelectorAll('nav.more a')].map((a) => a.getAttribute('href'))).toEqual([
      '/tonight', '/bachata-london-monday', '/bachata-london-tuesday', '/bachata-london-wednesday',
      '/bachata-london-thursday', '/parties', '/classes', '/learn-bachata-london',
    ]);
    expect(d.querySelector('footer')!.textContent).toBe('Bachata Calendar · London');
  });
  it('no undefined / null / NaN text; no category or price words', () => {
    const t = d.textContent!;
    expect(t).not.toMatch(/undefined|null|NaN/);
    expect(t).not.toMatch(/£|recurring/i);
  });
  it('CSS is scoped and the bar sits under the site header', () => {
    const css = d.querySelector('style')!.textContent!;
    expect(css).toContain('top:var(--app-header-h,60px)');
    expect(css).not.toMatch(/@import|:root|(^|\n)\s*(body|html)\s*\{/);
    const bare = css.split('\n').filter((l) => /^[.a-z*][^{]*\{/.test(l) && !l.startsWith('.wkp'));
    expect(bare).toEqual([]);
  });
});

describe('flag ON: other weekend shapes', () => {
  it('Saturday today: 2 day blocks', () => {
    const html = render(true, '2026-12-12', PROD_SHAPE);
    expect(barAnchors(html)).toBe(2);
    expect(text(html).querySelector('.kick')!.textContent).toBe('Sat 12 – Sun 13 Dec • 5 events');
  });
  it('Sunday today: 1 day block', () => {
    const html = render(true, '2026-12-13', PROD_SHAPE);
    expect(barAnchors(html)).toBe(1);
    expect(text(html).querySelector('.kick')!.textContent).toBe('Sun 13 Dec • 2 events');
  });
  it('empty day: .none sentence, other days still shown', () => {
    const html = render(true, '2026-12-10', PROD_SHAPE.filter((e) => e.instance_date !== '2026-12-13'));
    const d = text(html);
    expect(d.querySelector('#sun .none')!.textContent).toBe('Nothing listed for Sunday yet. See Tonight or all parties.');
    expect(d.querySelector('#sun .cnt')!.textContent).toBe('Nothing listed yet');
    expect(d.querySelectorAll('a.ev')).toHaveLength(5);
  });
  it('whole weekend empty: .allnone, no bar, h1 kept, no ItemList', () => {
    const html = render(true, '2026-12-10', []);
    const d = text(html);
    expect(d.querySelector('.allnone')!.textContent).toBe(
      'Nothing listed for this weekend yet.See Tonight or all parties, or browse a weekday: Monday, Tuesday, Wednesday, Thursday.',
    );
    expect(barAnchors(html)).toBe(0);
    expect(d.querySelector('h1')!.textContent).toBe('Bachata this weekend in London');
    expect(d.querySelector('.kick')!.textContent).toBe('Fri 11 – Sun 13 Dec');
    expect(html).not.toContain('ItemList');
    expect(count(html, /"@type":"FAQPage"/g)).toBe(1);
  });
  it('flyers skip a row with no cover: second row bare -> images on rows 1, 3 and 4', () => {
    const rows = [
      ev('f1', '2026-12-11', '19:00', 'One', fly(1)),
      ev('f2', '2026-12-11', '20:00', 'Two'),
      ev('f3', '2026-12-12', '19:00', 'Three', fly(3)),
      ev('f4', '2026-12-12', '20:00', 'Four', fly(4)),
      ev('f5', '2026-12-13', '19:00', 'Five', fly(5)),
    ];
    const got = [...text(render(true, '2026-12-10', rows)).querySelectorAll('a.ev')];
    expect(got.map((r) => r.querySelector('img') !== null)).toEqual([true, false, true, true, false]);
    expect(got.map((r) => r.classList.contains('hasfly'))).toEqual([true, false, true, true, false]);
  });
  it('empty cover_image_url: no <img>, time block shown', () => {
    const html = render(true, '2026-12-10', [ev('x', '2026-12-11', '20:15', 'No Flyer', { cover_image_url: '  ' })]);
    const row = text(html).querySelector('a.ev')!;
    expect(html).not.toContain('<img');
    expect(row.classList.contains('hasfly')).toBe(false);
    expect(row.querySelector('.tile')!.textContent).toBe('20:15');
  });
});

describe('hydration: flyer that failed before hydrate falls back to the time block', () => {
  let root: Root | undefined;
  afterEach(() => { act(() => root?.unmount()); root = undefined; document.body.innerHTML = ''; });
  const days = [{ key: '2026-12-11', events: PROD_SHAPE.slice(0, 2) }];
  const tree = () => (
    <MemoryRouter>
      <BachataWeekendPoster days={days} all={days[0].events} />
    </MemoryRouter>
  );
  it('no recoverable error; broken image -> noimg; good image kept', async () => {
    const c = document.createElement('div');
    document.body.appendChild(c);
    c.innerHTML = renderToString(tree());
    const imgs = c.querySelectorAll('img');
    expect(imgs).toHaveLength(2);
    // First image: errored before hydrate (complete, 0 natural width). Second: loaded.
    Object.defineProperty(imgs[0], 'complete', { value: true });
    Object.defineProperty(imgs[0], 'naturalWidth', { value: 0 });
    Object.defineProperty(imgs[1], 'complete', { value: true });
    Object.defineProperty(imgs[1], 'naturalWidth', { value: 800 });
    const onRecoverableError = vi.fn();
    await act(async () => { root = hydrateRoot(c, tree(), { onRecoverableError }); });
    expect(onRecoverableError).not.toHaveBeenCalled();
    const rows = c.querySelectorAll('a.ev');
    expect(rows[0].classList.contains('noimg')).toBe(true);
    expect(rows[0].querySelector('img')).toBeNull();
    expect(rows[1].classList.contains('noimg')).toBe(false);
    expect(rows[1].querySelector('img')).not.toBeNull();
  });
  it('onError after hydrate flips the row', async () => {
    const c = document.createElement('div');
    document.body.appendChild(c);
    c.innerHTML = renderToString(tree());
    await act(async () => { root = hydrateRoot(c, tree()); });
    const tileTime = () => c.querySelectorAll('a.ev')[1].querySelector('.tile > span')!;
    expect(tileTime().getAttribute('aria-hidden')).toBe('true');
    await act(async () => { c.querySelectorAll('img')[1].dispatchEvent(new Event('error')); });
    expect(c.querySelectorAll('a.ev')[1].classList.contains('noimg')).toBe(true);
    // Fix A: the flyer is gone, so the tile time is the one that is read out.
    expect(tileTime().hasAttribute('aria-hidden')).toBe(false);
    expect(tileTime().textContent).toBe('19:30');
  });
});
