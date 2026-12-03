import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script, no types
import { build, classify, dedupe, parseRows, renderMarkdown } from '../../scripts/inspect-report.mjs';

const row = (step: number, rule: string, sig: string, detail = 'd', url = 'https://x.test/organiser/e/1?tab=a') => ({ step, stepJson: {}, url, finding: { rule, sig, detail }, screenshot: `s${step}.png` });

describe('inspect-report', () => {
  it('dedupe merges one finding over 5 steps into count 5', () => {
    const rows = [1, 2, 3, 4, 5].map((s) => row(s, 'overflow', 'div.w'));
    const d = dedupe(rows);
    expect(d).toHaveLength(1);
    expect(d[0].count).toBe(5);
    expect(d[0].steps).toEqual([1, 2, 3, 4, 5]);
    expect(d[0].screenshot).toBe('s1.png');
  });
  it('one run only is maybe, both runs is confirmed', () => {
    const r1 = [row(1, 'tap-target', 'button')];
    expect(build(r1).maybe).toHaveLength(1);
    expect(build(r1).top).toBeNull();
    const b = build(r1, [row(9, 'tap-target', 'button')]);
    expect(b.confirmed).toHaveLength(1);
    expect(b.top?.rule).toBe('tap-target');
    expect(build(r1, [row(9, 'axe', 'x')]).confirmed).toHaveLength(0);
  });
  it('blocks-sale sorts above confusing', () => {
    const rows = [row(1, 'tap-target', 'a'), row(2, 'tap-target', 'a'), row(3, 'overflow', 'b')];
    const b = build(rows, rows);
    expect(b.confirmed.map((f: { rule: string }) => f.rule)).toEqual(['overflow', 'tap-target']);
    expect(renderMarkdown(b).startsWith('Top fix: overflow')).toBe(true);
  });
  it('typed-input-lost note blocks the sale, 3/3 does not', () => {
    expect(classify({ rule: 'note', detail: 'reloadMidSave: 1/3 typed values still in fields after reload' }).impact).toBe('blocks-sale');
    expect(classify({ rule: 'note', detail: 'reloadMidSave: 3/3 typed values still in fields after reload' }).impact).not.toBe('blocks-sale');
  });
  it('bad JSON names the line number', () => {
    expect(() => parseRows('{"a":1}\n\n{nope')).toThrow(/line 3/);
  });
  it('empty input gives top null', () => {
    expect(build(parseRows(''), parseRows('')).top).toBeNull();
    expect(renderMarkdown(build([])).startsWith('No confirmed finding')).toBe(true);
  });
});
