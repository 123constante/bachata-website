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
import { WEEKEND_FAQS, buildWeekendFaqJsonLd, weekendFaqs } from '@/pages/seo/weekendFaq';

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
  it('fix C: empty weekend has no day bar, so neither the FAQ text nor its JSON-LD mentions one', () => {
    const empty = text(render(true, '2026-12-10', []));
    const ld = (d: Element) => [...d.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => s.textContent!).filter((s) => s.includes('"FAQPage"'));
    expect(empty.querySelector('.days')).toBeNull();
    expect(empty.textContent).not.toMatch(/day bar/i);
    expect(ld(empty)).toHaveLength(1);
    expect(ld(empty)[0]).not.toMatch(/day bar/i);
    const parsed = JSON.parse(ld(empty)[0]) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    expect(parsed.mainEntity).toHaveLength(4);
    expect(parsed.mainEntity[0].acceptedAnswer.text).toBe('This page covers the weekend.');
    // One list for both: every visible Q&A is the JSON-LD Q&A, in order.
    const shown = [...empty.querySelectorAll('.faq details')].map((x) => [
      x.querySelector('summary')!.textContent, x.querySelector('p')!.textContent,
    ]);
    expect(shown).toEqual(parsed.mainEntity.map((m) => [m.name, m.acceptedAnswer.text]));
    expect(shown.map((x) => x[0])).toEqual(WEEKEND_FAQS.map((f) => f.q));
    expect(shown.slice(1).map((x) => x[1])).toEqual(WEEKEND_FAQS.slice(1).map((f) => f.a));

    const full = text(render(true, '2026-12-10', PROD_SHAPE));
    expect(full.querySelector('.faq')!.textContent).toContain('Use the day bar');
    expect(ld(full)).toHaveLength(1);
    expect(ld(full)[0]).toContain('Use the day bar');
    expect(weekendFaqs(true)).toBe(WEEKEND_FAQS);
    expect(buildWeekendFaqJsonLd()).toEqual(buildWeekendFaqJsonLd(WEEKEND_FAQS));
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

describe('fix D: the lit day tab follows the tap and the scroll', () => {
  type IoCb = (entries: { isIntersecting: boolean; target: Element }[]) => void;
  const io = { cb: undefined as IoCb | undefined, opts: undefined as { rootMargin?: string } | undefined, seen: [] as Element[], off: 0 };
  class StubIO {
    constructor(cb: IoCb, opts?: { rootMargin?: string }) { io.cb = cb; io.opts = opts; io.seen = []; }
    observe(el: Element) { io.seen.push(el); }
    disconnect() { io.off += 1; }
  }
  const w = window as unknown as Record<string, unknown>;
  let root: Root | undefined;
  afterEach(() => {
    act(() => root?.unmount()); root = undefined; document.body.innerHTML = '';
    delete w.IntersectionObserver; io.cb = undefined; io.off = 0;
  });
  const byDay = (k: string) => ({ key: k, events: PROD_SHAPE.filter((e) => e.instance_date === k) });
  const days = ['2026-12-11', '2026-12-12', '2026-12-13'].map(byDay);
  const tree = () => (
    <MemoryRouter>
      <BachataWeekendPoster days={days} all={PROD_SHAPE} />
    </MemoryRouter>
  );
  const mount = async () => {
    const c = document.createElement('div');
    document.body.appendChild(c);
    c.innerHTML = renderToString(tree());
    const server = c.querySelector('.days')!.outerHTML;
    const onRecoverableError = vi.fn();
    await act(async () => { root = hydrateRoot(c, tree(), { onRecoverableError }); });
    return { c, server, onRecoverableError };
  };
  const lit = (c: Element) => [...c.querySelectorAll('.days a')].map((a) => a.classList.contains('on'));

  it('server markup: no moved, no on; hydrate changes nothing and reports no error', async () => {
    const html = renderToString(tree()).split('</style>')[1]; // markup only: the CSS names .moved
    expect(html).not.toContain('moved');
    expect(html).not.toContain('class="on"');
    const { c, server, onRecoverableError } = await mount();
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(c.querySelector('.days')!.outerHTML).toBe(server);
    expect(c.querySelector('.days')!.className).toBe('days');
  });
  it('tap on the second tab: bar is moved, only that tab is on, href unchanged, jump not blocked', async () => {
    const { c } = await mount();
    const tab = c.querySelectorAll('.days a')[1];
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    await act(async () => { tab.dispatchEvent(click); });
    expect(click.defaultPrevented).toBe(false);
    expect(c.querySelector('.days')!.className).toBe('days moved');
    expect(lit(c)).toEqual([false, true, false]);
    expect([...c.querySelectorAll('.days a')].map((a) => a.getAttribute('href'))).toEqual(['#fri', '#sat', '#sun']);
  });
  it('scroll: an intersecting third section moves on to the third tab; unmount disconnects', async () => {
    w.IntersectionObserver = StubIO;
    document.documentElement.style.setProperty('--app-header-h', '56px');
    const { c, onRecoverableError } = await mount();
    document.documentElement.style.removeProperty('--app-header-h');
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(io.seen.map((s) => s.id)).toEqual(['fri', 'sat', 'sun']);
    // Top inset = site header (56) + day bar (jsdom: 0) + 8; bottom 60%.
    expect(io.opts!.rootMargin).toBe('-64px 0px -60% 0px');
    expect(lit(c)).toEqual([false, false, false]);
    await act(async () => { io.cb!([{ isIntersecting: false, target: io.seen[1] }]); });
    expect(c.querySelector('.days')!.className).toBe('days');
    await act(async () => { io.cb!([{ isIntersecting: true, target: io.seen[2] }]); });
    expect(c.querySelector('.days')!.className).toBe('days moved');
    expect(lit(c)).toEqual([false, false, true]);
    // Scrolling back up: Sunday leaves; nothing in view keeps the last light.
    await act(async () => { io.cb!([{ isIntersecting: false, target: io.seen[2] }]); });
    expect(lit(c)).toEqual([false, false, true]);
    // Friday and Saturday share the band: the later one is lit...
    await act(async () => { io.cb!([{ isIntersecting: true, target: io.seen[0] }]); });
    expect(lit(c)).toEqual([true, false, false]);
    await act(async () => { io.cb!([{ isIntersecting: true, target: io.seen[1] }]); });
    expect(lit(c)).toEqual([false, true, false]);
    // ...and when Saturday scrolls back out, Friday (which fired no event) takes it back.
    await act(async () => { io.cb!([{ isIntersecting: false, target: io.seen[1] }]); });
    expect(lit(c)).toEqual([true, false, false]);
    act(() => root?.unmount()); root = undefined;
    expect(io.off).toBe(1);
  });
  describe('fix E: back to the top clears the light', () => {
    // jsdom: --app-header-h unset -> 60, day bar 0, so the edge is 60 + 0 + 8 = 68.
    const startOn3 = async () => {
      w.IntersectionObserver = StubIO;
      const m = await mount();
      await act(async () => { io.cb!([{ isIntersecting: true, target: io.seen[2] }]); });
      expect(lit(m.c)).toEqual([false, false, true]);
      return m;
    };
    const firstTop = (c: Element, top: number) => {
      const first = c.querySelector('section.day')!;
      first.getBoundingClientRect = () => ({ top }) as DOMRect;
    };
    const leave3 = (c: Element) => act(async () => { io.cb!([{ isIntersecting: false, target: io.seen[2] }]); });
    it('back at the top: no tab is on and the bar is not moved', async () => {
      const { c } = await startOn3();
      firstTop(c, 600);
      await leave3(c);
      expect(lit(c)).toEqual([false, false, false]);
      expect(c.querySelector('.days')!.className).toBe('days');
    });
    it('below the last day: the third tab stays on', async () => {
      const { c } = await startOn3();
      firstTop(c, -2000);
      await leave3(c);
      expect(lit(c)).toEqual([false, false, true]);
      expect(c.querySelector('.days')!.className).toBe('days moved');
    });
    it('the edge: exactly head + bar + 8 keeps the light, one pixel more clears it', async () => {
      const { c } = await startOn3();
      firstTop(c, 68);
      await leave3(c);
      expect(lit(c)).toEqual([false, false, true]);
      firstTop(c, 69);
      await leave3(c);
      expect(lit(c)).toEqual([false, false, false]);
    });
    it('after the reset, a tap on the second tab lights it again', async () => {
      const { c } = await startOn3();
      firstTop(c, 600);
      await leave3(c);
      expect(lit(c)).toEqual([false, false, false]);
      await act(async () => { c.querySelectorAll('.days a')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
      expect(lit(c)).toEqual([false, true, false]);
    });
  });
  it('whole weekend empty: nothing to watch, no observer made', async () => {
    w.IntersectionObserver = StubIO;
    const c = document.createElement('div');
    document.body.appendChild(c);
    const empty = () => (
      <MemoryRouter>
        <BachataWeekendPoster days={days.map((x) => ({ ...x, events: [] }))} all={[]} />
      </MemoryRouter>
    );
    c.innerHTML = renderToString(empty());
    await act(async () => { root = hydrateRoot(c, empty()); });
    expect(io.cb).toBeUndefined();
  });
  it('CSS: the first tab gives up the light only once the bar has moved', () => {
    const css = renderToString(tree());
    const at = css.indexOf('.wkp .days a:first-child small,.wkp .days a.on small{color:var(--hot)}');
    const rest = css.slice(at).split(/\r?\n/);
    expect(at).toBeGreaterThan(-1);
    expect(rest[1]).toBe('.wkp .days.moved a:first-child:not(.on){color:var(--dim);border-bottom-color:transparent}');
    expect(rest[2]).toBe('.wkp .days.moved a:first-child:not(.on) small{color:#777}');
  });
});

describe('fix F: the intro line only when there is something to pick', () => {
  let root: Root | undefined;
  afterEach(() => { act(() => root?.unmount()); root = undefined; document.body.innerHTML = ''; });
  const mk = (rows: CalendarEventRow[]) => () => (
    <MemoryRouter>
      <BachataWeekendPoster
        days={['2026-12-11', '2026-12-12', '2026-12-13'].map((k) => ({ key: k, events: rows.filter((e) => e.instance_date === k) }))}
        all={rows}
      />
    </MemoryRouter>
  );
  const hydrate = async (t: () => JSX.Element) => {
    const c = document.createElement('div');
    document.body.appendChild(c);
    c.innerHTML = renderToString(t());
    const onRecoverableError = vi.fn();
    await act(async () => { root = hydrateRoot(c, t(), { onRecoverableError }); });
    act(() => root?.unmount()); root = undefined;
    return onRecoverableError;
  };
  it('empty weekend: no .intro, no "Pick a day", hydrates clean', async () => {
    const t = mk([]);
    const c = document.createElement('div');
    c.innerHTML = renderToString(t());
    expect(c.querySelector('.intro')).toBeNull();
    expect(c.textContent).not.toContain('Pick a day');
    expect(c.textContent).toContain('Nothing listed for this weekend yet.');
    expect(await hydrate(t)).not.toHaveBeenCalled();
  });
  it('weekend with events: exactly one .intro with the exact text, hydrates clean', async () => {
    const t = mk(PROD_SHAPE);
    const c = document.createElement('div');
    c.innerHTML = renderToString(t());
    const intro = c.querySelectorAll('.intro');
    expect(intro).toHaveLength(1);
    expect(intro[0].textContent).toBe('Pick a day. Tap an event for details.');
    expect(await hydrate(t)).not.toHaveBeenCalled();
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
