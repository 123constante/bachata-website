/**
 * The dancer theme cannot leak into the main site, its values are the tokens,
 * and every text pair meets WCAG AA. Also: the sheet is imported by the shell
 * and by nothing else (never globally).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { DANCER_TOKENS, TEXT_PAIRS, contrastRatio } from '@/modules/dancer-app/theme/tokens';

const ROOT = path.resolve(__dirname, '../..');
const css = readFileSync(path.join(ROOT, 'src/modules/dancer-app/theme/dancer.css'), 'utf8');
const SCOPE = '[data-profile="dancer"]';

/** The ONE at-rule the sheet may hold (owner 2026-12-28): the "Dancer" label hides at 320 wide so the logo shows whole. */
const LABEL_RULE = /@media \(max-width: 340px\) \{\s*(\[data-profile="dancer"\] \.da-header \.da-type-label \{ display: none; \})\s*\}/;

/** Selector lists of every rule in the sheet (comments stripped; the one label rule is read like any other). */
const selectors = (sheet: string): string[] => {
  const body = sheet.replace(/\/\*[\s\S]*?\*\//g, '').replace(LABEL_RULE, '$1');
  return [...body.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(',').map((s) => s.trim()));
};

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe('dancer.css', () => {
  it('has no at-rules but the 320-wide label one, and no nesting (everything is a plain scoped rule)', () => {
    const all = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(all).toMatch(LABEL_RULE);
    const body = all.replace(LABEL_RULE, '');
    expect(body).not.toMatch(/@/);
    expect(selectors(css).length).toBeGreaterThan(5);
  });

  it.each(selectors(css))('selector "%s" is scoped to [data-profile="dancer"]', (sel) => {
    expect(sel.startsWith(SCOPE)).toBe(true);
  });

  it('declares every token with exactly the tokens.ts value', () => {
    for (const [name, value] of Object.entries(DANCER_TOKENS)) {
      const m = css.match(new RegExp(`${name.replace(/[-]/g, '\\-')}:\\s*([^;]+);`));
      expect(m?.[1]?.trim().toUpperCase(), name).toBe(value.toUpperCase());
    }
  });

  it('uses no raw colour outside the token declarations', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--da-[a-z0-9-]+:\s*#[0-9a-f]{6};/gi, '');
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('contrast (WCAG 2.x)', () => {
  it.each(TEXT_PAIRS.map((p) => [p.fg, p.bg, p.min] as const))('%s on %s >= %s', (fg, bg, min) => {
    expect(contrastRatio(DANCER_TOKENS[fg], DANCER_TOKENS[bg])).toBeGreaterThanOrEqual(min);
  });

  it('the formula is the standard one (black on white = 21, same colour = 1)', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });
});

/** The declarations of the ONE rule whose selector list is exactly `sel`. */
const ruleBody = (sheet: string, sel: string): string => {
  const body = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const m = [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((r) => r[1].trim() === sel);
  return m ? m[2] : '';
};

describe('.da-tap never beats a block\'s own colour or layout (review B3)', () => {
  // `[data-profile="dancer"] .da-tap` is specificity 0,2,0; a Tailwind class is 0,1,0. A colour or display there won
  // over LINK_PRIMARY's text-[var(--btnfg)] (white on ember, 2.96:1) and over RateNudge's block tile.
  const tap = ruleBody(css, '[data-profile="dancer"] .da-tap');
  it('the rule exists and keeps the 44px target', () => {
    expect(tap).toMatch(/min-height:\s*var\(--da-tap\)/);
  });
  it.each(['color', 'display', 'justify-content', 'align-items'])('declares no %s', (prop) => {
    expect(tap).not.toMatch(new RegExp(`(^|[;\\s])${prop}\\s*:`));
  });
});

/** Ember world values (src/modules/organiser/ui/ember.css), which the dancer screens mostly render with (review N9). */
const emberCss = readFileSync(path.join(ROOT, 'src/modules/organiser/ui/ember.css'), 'utf8');
const ember = (name: string): string => {
  const start = emberCss.search(/^\.ember-world,/m);
  const block = emberCss.slice(start, emberCss.indexOf('}', start));
  const m = block.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, 'i'));
  if (!m) throw new Error(`--${name} not found in the ember-world block`);
  return m[1];
};

describe('contrast of the Ember pairs the dancer screens render (review N9)', () => {
  it.each([
    ['btnfg', 'btn'], // the primary button and LINK_PRIMARY (B3)
    ['fg', 'bg'], ['fg', 'card'], ['fg', 'card2'],
    ['mut', 'bg'], ['mut', 'card'], ['mut', 'card2'],
    ['gold-fg', 'bg'], ['gold-fg', 'card'], ['gold-fg', 'card2'],
    ['danger', 'card'],
  ])('--%s on --%s >= 4.5', (fg, bg) => {
    expect(contrastRatio(ember(fg), ember(bg))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the sheet is imported by the shell only', () => {
  it('exactly one importer, shell/DancerAppShell.tsx; nothing outside the module imports it', () => {
    const importers = walk(path.join(ROOT, 'src'))
      .filter((f) => /\.(tsx?|css)$/.test(f))
      .filter((f) => /dancer\.css['"]/.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
    expect(importers).toEqual(['src/modules/dancer-app/shell/DancerAppShell.tsx']);
  });
});

describe('one focus ring for every control in the dancer app (review N6)', () => {
  // SummaryRow / Chip buttons, the hero, lineup and nights links and the inputs fell back to the browser's 1px ring;
  // only .da-tap had the 2px --da-focus one. One rule on the dancer root now covers every focusable kind. Written as a
  // plain selector list, not :is(a, button, ...): the scope check above splits selector lists on commas.
  const KINDS = ['a', 'button', 'input', 'select', 'textarea', '[role="button"]', '[role="radio"]', '[role="switch"]'];
  const want = KINDS.map((k) => `${SCOPE} ${k}:focus-visible`);
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((r) => {
    const sels = r[1].split(',').map((s) => s.trim());
    return want.every((w) => sels.includes(w));
  });
  const focus = rule ? rule[2] : '';
  it('ONE rule lists every focusable kind, each scoped to the dancer root', () => {
    expect(focus).not.toBe('');
  });
  it('draws the 2px --da-focus outline, offset 2px', () => {
    expect(focus).toMatch(/outline:\s*2px solid var\(--da-focus\)/);
    expect(focus).toMatch(/outline-offset:\s*2px/);
  });
});
