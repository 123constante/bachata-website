import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error -- plain .mjs script library, no types
import { applyExceptions, compareProps, diffCase, formatDiff, matchElements, sides } from '../scripts/lib/screenCheckCompare.mjs';
// @ts-expect-error -- plain .mjs script, no types
import { collect } from '../scripts/screen-check.mjs';

type El = Record<string, unknown>;
const el = (over: El = {}): El => ({
  id: 0, tag: 'p', cls: '', text: 'Hello', kind: 'line', anchor: null, x: 18, y: 76, w: 350, h: 33,
  fontSize: '16px', fontWeight: '400', lineHeight: 'normal', color: 'rgb(21, 19, 17)', backgroundColor: 'rgba(0, 0, 0, 0)', margin: '0px',
  ...over,
});

describe('screen-check comparer', () => {
  it('expands margin shorthand', () => {
    expect(sides('6px 78px 16px')).toEqual([6, 78, 16, 78]);
    expect(sides('auto')).toBeNull();
  });

  it('a matching element has no difference; 2px box and 0.5px font are tolerated', () => {
    expect(compareProps(el(), el({ x: 20, h: 31, fontSize: '16.4px', margin: '1px' }))).toEqual([]);
  });

  it('reports each property out of tolerance with spec and built value', () => {
    const d = compareProps(el(), el({ y: 80, fontWeight: '600', color: 'rgb(0, 0, 0)', margin: '0px 0px 18px', lineHeight: '20px' }));
    expect(d.map((x: El) => x.property)).toEqual(['y', 'lineHeight', 'fontWeight', 'color', 'margin']);
    expect(d[0]).toEqual({ property: 'y', spec: '76', built: '80' });
  });

  it('matches by text, same tag first (button over its inner span), anchors for textless boxes', () => {
    const spec = [el({ tag: 'button', text: 'Go', cls: 'o' }), el({ tag: 'div', cls: 'face on', text: '' })];
    const built = [el({ id: 1, tag: 'span', text: '', kind: 'box', ancestors: [2] }), el({ id: 2, tag: 'button', text: 'Go', kind: 'button' }), el({ id: 3, tag: 'div', text: '', kind: 'box', anchor: 'face' })];
    const { pairs, missing, extras } = matchElements(spec, built, { face: '.x' });
    expect(pairs.map((p: { built: El }) => p.built.id)).toEqual([3, 2]);
    expect(missing).toEqual([]);
    expect(extras).toEqual([]);
  });

  it('missing spec text and extra buttons or lines are differences', () => {
    const spec = [el({ tag: 'h1', text: 'Your photo' }), el({ text: 'Gone line' })];
    const built = [el({ id: 1, tag: 'h1', text: 'Your photo' }), el({ id: 2, tag: 'button', text: 'Skip', kind: 'button' }), el({ id: 3, text: 'New line' })];
    const lines = diffCase('Case', spec, built).map(formatDiff);
    expect(lines).toEqual([
      'Case, p "Gone line", present, yes, missing',
      'Case, button "Skip", present, absent, extra button',
      'Case, p "New line", present, absent, extra line',
    ]);
  });

  it('exceptions move a difference out of the kept list', () => {
    const diffs = diffCase('Case', [el({ text: 'A' })], [el({ text: 'A', color: 'red' })]);
    const { kept, excepted } = applyExceptions(diffs, [{ case: '*', element: '"A"', property: 'color', reason: 'r' }]);
    expect(kept).toEqual([]);
    expect(excepted).toHaveLength(1);
  });
});

describe('screen-check: no false pass (review 3463-r1)', () => {
  const anchors = { go: '[data-testid="go"]' };
  const lines = (spec: El[], built: El[]) => diffCase('C', spec, built, anchors).map(formatDiff);

  it('B1: an anchored main button with other text is a difference', () => {
    const spec = [el({ tag: 'button', cls: 'go', text: 'Next' })];
    const built = [el({ id: 1, tag: 'button', kind: 'button', anchor: 'go', text: 'Delete account' })];
    expect(lines(spec, built)).toEqual(['C, button.go "Next", text, Next, Delete account']);
  });

  it('B2: a blank built button is missing text, and its font and colour are still checked', () => {
    const spec = [el({ tag: 'button', cls: 'go', text: 'Next' })];
    const built = [el({ id: 1, tag: 'button', kind: 'button', anchor: 'go', text: '', fontWeight: '700', color: 'rgb(255, 0, 0)' })];
    expect(lines(spec, built)).toEqual([
      'C, button.go "Next", text, Next, (none)',
      'C, button.go "Next", fontWeight, 400, 700',
      'C, button.go "Next", color, rgb(21, 19, 17), rgb(255, 0, 0)',
    ]);
  });

  it('B3: an extra line containing spec text is a difference (exact, not substring)', () => {
    const spec = [el({ tag: 'h1', text: 'Your photo' })];
    const built = [el({ id: 1, tag: 'h1', text: 'Your photo' }), el({ id: 2, text: 'Your photo could not be saved', y: 120 }), el({ id: 3, text: 'photo', y: 160 })];
    expect(lines(spec, built)).toEqual([
      'C, p "Your photo could not be saved", present, absent, extra line',
      'C, p "photo", present, absent, extra line',
    ]);
  });

  it('B4: a duplicated button or line is a difference (one to one)', () => {
    const spec = [el({ tag: 'button', text: 'Next' }), el({ text: 'Hi', y: 10 })];
    const built = [
      el({ id: 1, tag: 'button', kind: 'button', text: 'Next' }), el({ id: 2, tag: 'button', kind: 'button', text: 'Next', y: 200 }),
      el({ id: 3, text: 'Hi', y: 10 }), el({ id: 4, text: 'Hi', y: 300 }),
    ];
    expect(lines(spec, built)).toEqual([
      'C, button "Next", present, absent, extra button',
      'C, p "Hi", present, absent, extra line',
    ]);
  });

  it('B4: an inner element with no own text of a matched button is not an extra', () => {
    const spec = [el({ tag: 'button', text: 'Next' })];
    const built = [el({ id: 1, tag: 'button', kind: 'button', text: 'Next' }), el({ id: 2, tag: 'span', text: '', kind: 'box', ancestors: [1] })];
    expect(lines(spec, built)).toEqual([]);
  });

  it('own text: <span><b>A</b>B<u>C</u></span> matches its spec (own text "B", children their own)', () => {
    const spec = [el({ tag: 'span', text: 'B' }), el({ tag: 'b', text: 'A' }), el({ tag: 'u', text: 'C' })];
    const built = [el({ id: 1, tag: 'span', text: 'B' }), el({ id: 2, tag: 'b', text: 'A', ancestors: [1] }), el({ id: 3, tag: 'u', text: 'C', ancestors: [1] })];
    expect(lines(spec, built)).toEqual([]);
  });

  it('own text: a child line added inside a paired element is an extra', () => {
    const spec = [el({ tag: 'div', cls: 'card', text: 'Title' })];
    const built = [el({ id: 1, tag: 'div', cls: 'card', text: 'Title' }), el({ id: 2, tag: 'p', text: 'Added', ancestors: [1] })];
    expect(lines(spec, built)).toEqual(['C, p "Added", present, absent, extra line']);
  });

  it('own text: a child button added inside a paired element is an extra', () => {
    const spec = [el({ tag: 'div', text: 'Title' })];
    const built = [el({ id: 1, tag: 'div', text: 'Title' }), el({ id: 2, tag: 'button', kind: 'button', text: 'Extra', ancestors: [1] })];
    expect(lines(spec, built)).toEqual(['C, button "Extra", present, absent, extra button']);
  });

  it('S1: a textless textarea, mini button or qr box is compared by box, or reported missing', () => {
    const spec = [
      el({ tag: 'textarea', cls: 'f', text: '', y: 200, h: 120 }),
      el({ tag: 'button', cls: 'mini', text: '', y: 400, h: 108 }),
      el({ tag: 'span', cls: 'qr', text: '', y: 520, w: 80, h: 80 }),
      el({ tag: 'div', cls: 'mid', text: '' }),
    ];
    const built = [el({ id: 1, tag: 'textarea', text: '', kind: 'box', y: 200, h: 60 }), el({ id: 2, tag: 'button', text: '', kind: 'button', y: 400, h: 108 })];
    expect(lines(spec, built)).toEqual([
      'C, span.qr, present, yes, missing',
      'C, textarea.f, height, 120, 60',
    ]);
    expect(matchElements(spec, built, anchors).layout).toHaveLength(1);
  });
});

describe('screen-check: wrapper stand-in', () => {
  const textStyle = { fontSize: '14px', fontWeight: '600', lineHeight: '20px', color: 'rgb(255, 255, 255)' };
  const lines = (spec: El[], built: El[]) => diffCase('C', spec, built).map(formatDiff);
  const btnSpec = el({ tag: 'button', cls: 'b', text: 'Crop', x: 18, y: 600, w: 354, h: 54, backgroundColor: 'rgb(0, 0, 0)', ...textStyle });
  const wrapper = (over: El = {}) => el({ id: 1, tag: 'button', kind: 'button', text: '', x: 18, y: 600, w: 354, h: 54, backgroundColor: 'rgb(0, 0, 0)', ...over });
  const inner = (over: El = {}) => el({ id: 2, tag: 'span', kind: 'line', text: 'Crop', x: 180, y: 617, w: 40, h: 21, ancestors: [1], ...textStyle, ...over });

  it('button > span matches a button spec; wrapper and span are not extras', () => {
    expect(lines([btnSpec], [wrapper(), inner()])).toEqual([]);
  });

  it('a mockup that really has div > span still pairs each with its own box', () => {
    const spec = [el({ tag: 'div', cls: 'box', text: '', x: 18, y: 600, w: 354, h: 54 }), el({ tag: 'span', text: 'Crop', x: 180, y: 617, w: 40, h: 21, ...textStyle })];
    const built = [wrapper({ tag: 'div', kind: 'box' }), inner()];
    expect(lines(spec, built)).toEqual([]);
  });

  it('two text-bearing descendants: the wrapper never stands in', () => {
    const second = inner({ id: 3, text: 'More', x: 230 });
    expect(lines([btnSpec], [wrapper(), inner(), second])).toContain('C, button.b "Crop", width, 354, 40');
  });

  it('wrong colour on the inner span is a difference', () => {
    expect(lines([btnSpec], [wrapper(), inner({ color: 'rgb(255, 0, 0)' })])).toEqual(['C, button.b "Crop", color, rgb(255, 255, 255), rgb(255, 0, 0)']);
  });

  it('wrong wrapper height is a difference', () => {
    expect(lines([btnSpec], [wrapper({ h: 40 }), inner()])).toEqual(['C, button.b "Crop", height, 54, 40']);
  });

  it('inner red background is still a difference (no stand-in)', () => {
    expect(lines([btnSpec], [wrapper(), inner({ backgroundColor: 'rgb(255, 0, 0)' })]).length).toBeGreaterThan(0);
  });

  it('inner 20px margin is still a difference (no stand-in)', () => {
    expect(lines([btnSpec], [wrapper(), inner({ margin: '20px' })]).length).toBeGreaterThan(0);
  });

  it('a textless icon button inside a stand-in wrapper is still an extra', () => {
    const icon = el({ id: 4, tag: 'button', kind: 'button', text: '', x: 330, y: 610, w: 30, h: 30, ancestors: [1], backgroundColor: 'rgba(0, 0, 0, 0)' });
    expect(lines([btnSpec], [wrapper(), inner(), icon]).some((l: string) => l.endsWith('present, absent, extra button'))).toBe(true);
  });

  it('a > svg + span matches a tab spec (svg is not collected, so one text descendant)', () => {
    const spec = el({ tag: 'a', cls: 'tab', text: 'Home', x: 0, y: 780, w: 97, h: 64, ...textStyle });
    const built = [wrapper({ tag: 'a', x: 0, y: 780, w: 97, h: 64, backgroundColor: 'rgba(0, 0, 0, 0)' }), inner({ text: 'Home', x: 30, y: 820, w: 36, h: 14 })];
    expect(lines([spec], built)).toEqual([]);
  });
});

describe('screen-check collect (in-page)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('S2: content under an opacity:0 ancestor is not visible', () => {
    type Fake = { tagName: string; parentElement: Fake | null; style: Record<string, string>; text: string };
    const body: Fake = { tagName: 'BODY', parentElement: null, style: { opacity: '1' }, text: '' };
    const mk = (tagName: string, parent: Fake, opacity: string, text: string): Fake => ({ tagName, parentElement: parent, style: { opacity }, text });
    const wrap = mk('DIV', body, '0', '');
    const hidden = mk('P', wrap, '1', 'Your photo could not be saved');
    const shown = mk('P', body, '1', 'Hello');
    const els = [wrap, hidden, shown].map((f) => Object.assign(f, {
      className: '', type: '', innerText: f.text, getAttribute: () => null,
      childNodes: f.text ? [{ nodeType: 3, textContent: f.text }] : [],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 20 }),
    }));
    vi.stubGlobal('document', { body: { ...body, querySelectorAll: () => els }, documentElement: null });
    vi.stubGlobal('getComputedStyle', (e: Fake) => ({ visibility: 'visible', display: 'block', ...e.style }));
    vi.stubGlobal('scrollX', 0);
    vi.stubGlobal('scrollY', 0);
    expect(collect().map((e: El) => e.text)).toEqual(['Hello']);
  });

  it('own text: only direct text nodes, trimmed, joined by one space, first 120 chars; inputs empty', () => {
    const body = { tagName: 'BODY', parentElement: null, style: {} };
    const node = (t: string) => ({ nodeType: 3, textContent: t });
    const kid = { nodeType: 1, textContent: 'A' };
    const mk = (tagName: string, childNodes: unknown[], innerText: string) => ({
      tagName, parentElement: body, style: {}, className: '', type: '', innerText, childNodes, getAttribute: () => null,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 20 }),
    });
    const els = [mk('SPAN', [kid, node(' B '), kid, node('C')], 'A B C'), mk('P', [node('x'.repeat(200))], 'x'), mk('INPUT', [], 'v')];
    vi.stubGlobal('document', { body: { ...body, querySelectorAll: () => els }, documentElement: null });
    vi.stubGlobal('getComputedStyle', () => ({ visibility: 'visible', display: 'block', opacity: '1' }));
    vi.stubGlobal('scrollX', 0);
    vi.stubGlobal('scrollY', 0);
    expect(collect().map((e: El) => e.text)).toEqual(['B C', 'x'.repeat(120), '']);
  });
});
