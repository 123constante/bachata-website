import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/modules/organiser/p3/theme/p3.css', 'utf8');

describe('p3 switch look', () => {
  it('button switches draw no ::after knob (the <i> is the knob)', () => {
    expect(css).toMatch(/\.p3-theme button\.p3-switch::after\s*\{\s*content:\s*none;\s*\}/);
  });
  it('checkbox switch keeps its ::after knob', () => {
    expect(css).toMatch(/\.p3-theme \.p3-switch::after\s*\{\s*content:\s*''/);
    expect(css).toMatch(/\.p3-check-switch input:checked \+ \.p3-switch::after/);
  });
});
