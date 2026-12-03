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
    expect(() => parseRows('{"a":1}\n\n{nope\n{"b":2}')).toThrow(/line 3/);
  });
  it('empty input gives top null', () => {
    expect(build(parseRows(''), parseRows('')).top).toBeNull();
    expect(renderMarkdown(build([])).startsWith('No confirmed finding')).toBe(true);
  });
  it('3/3 then 1/3 note on one path stay separate, 1/3 first and blocks-sale', () => {
    const rows = [row(1, 'note', 'note', 'reloadMidSave: 3/3 typed values kept'), row(2, 'note', 'note', 'reloadMidSave: 1/3 typed values kept')];
    const b = build(rows);
    expect(b.notes).toHaveLength(2);
    expect(b.notes[0].detail).toContain('1/3');
    expect(b.notes[0].impact).toBe('blocks-sale');
    expect(b.top).toBeNull();
    const md = renderMarkdown(b);
    expect(md.split('\n')[0]).toBe('No confirmed finding');
    expect(md.split('\n')[1]).toBe('Typed input lost: /organiser/e/1');
  });
  it('note only in run 2 (1/3) is kept and surfaces typed input lost', () => {
    const b = build([row(1, 'note', 'note', 'x: 3/3 typed values kept')], [row(1, 'note', 'note', 'x: 3/3 typed values kept'), row(2, 'note', 'note', 'x: 1/3 typed values kept')]);
    expect(b.notes).toHaveLength(2);
    expect(b.notes[0].detail).toContain('1/3');
    expect(b.notes[0].impact).toBe('blocks-sale');
    expect(renderMarkdown(b)).toContain('Typed input lost');
  });
  it('masks email-like text in markdown', () => {
    const md = renderMarkdown(build([row(1, 'axe', 'x', 'label for jo.bloggs@example.com missing')]));
    expect(md).toContain('[email]');
    expect(md).not.toContain('example.com');
  });
  it('same-step duplicate rows count once; rows without step count each', () => {
    const d = dedupe([row(1, 'axe', 'x'), row(1, 'axe', 'x'), row(2, 'axe', 'x')]);
    expect(d[0].count).toBe(2);
    const noStep = [{ url: 'https://x.test/a', finding: { rule: 'axe', sig: 'x', detail: 'd' } }, { url: 'https://x.test/a', finding: { rule: 'axe', sig: 'x', detail: 'd' } }];
    expect(dedupe(noStep)[0].count).toBe(2);
  });
  it('truncated last line is skipped, no throw', () => {
    expect(parseRows('{"a":1}\n{"b":2')).toEqual([{ a: 1 }]);
    expect(parseRows('{"a":1}\n{"b":2\n')).toEqual([{ a: 1 }]);
  });
});
