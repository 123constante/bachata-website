// P319: ticket editor orange buttons and text must pass WCAG AA (4.5:1) on white; small links keep a 44px tap width.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', 'ticketList.css'), 'utf8');
const rule = (sel: string) => {
  const hit = css.split(/\r?\n/).find((l) => l.trimStart().startsWith(sel + ' {'));
  if (!hit) throw new Error(`no rule ${sel}`);
  return hit;
};
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const colour = (line: string, prop: RegExp) => (line.match(prop) ?? [])[1];

describe('ticket editor contrast and tap width (P319)', () => {
  it('white on the orange fill passes 4.5:1 for the main and pay buttons', () => {
    for (const sel of ['.tix3-btn', '.tix3-pay-btn']) {
      expect(ratio('#ffffff', colour(rule(sel), /background:\s*(#[0-9a-f]{6})/i)!)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('orange Clear text on white passes 4.5:1', () => {
    expect(ratio('#ffffff', colour(rule('.tix3 .tix3-sdclear'), /[; ]color:\s*(#[0-9a-f]{6})/i)!)).toBeGreaterThanOrEqual(4.5);
  });
  it('Back and Clear are at least 44px wide as well as tall', () => {
    for (const sel of ['.tix3-back', '.tix3 .tix3-sdclear']) expect(rule(sel)).toMatch(/min-width:\s*44px/);
  });
});
