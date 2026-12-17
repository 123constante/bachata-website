import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain .mjs script library, no types
import { applyExceptions, compareProps, diffCase, formatDiff, matchElements, sides } from '../scripts/lib/screenCheckCompare.mjs';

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
    const built = [el({ id: 1, tag: 'span', text: 'Go' }), el({ id: 2, tag: 'button', text: 'Go', kind: 'button' }), el({ id: 3, tag: 'div', text: '', kind: 'box', anchor: 'face' })];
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
