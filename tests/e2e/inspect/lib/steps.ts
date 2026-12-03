import type { Page } from '@playwright/test';
import { assertWalkValue, recordCreated, WALK_PREFIX } from './walkGuard';

export type BadKind = 'empty' | 'emoji' | 'script' | 'rtl' | 'spaces';
export type Step =
  | { goto: string }
  | { tap: string; exact?: boolean; role?: string; nth?: number; allowDestructive?: boolean }
  | { fill: string; value: string }
  | { shot: string }
  | { doubleTap: string }
  | { longInput: string; chars?: number }
  | { offline: boolean }
  | { reloadMidSave: string }
  | { badInput: string; kind: BadKind };

const BAD_KINDS: BadKind[] = ['empty', 'emoji', 'script', 'rtl', 'spaces'];
const str = (v: unknown) => typeof v === 'string' && v.length > 0;

/** Pure: validate the parsed JSON (array of steps). Throws on anything unknown. */
export function parseSteps(json: unknown): Step[] {
  if (!Array.isArray(json)) throw new Error('steps: expected a JSON array of steps');
  return json.map((raw, i) => {
    const s = raw as Record<string, unknown>;
    const bad = (why: string): never => {
      throw new Error(`steps[${i}]: ${why}: ${JSON.stringify(raw)}`);
    };
    if (!s || typeof s !== 'object') return bad('not an object');
    if ('goto' in s) return str(s.goto) ? (s as Step) : bad('goto needs a path');
    if ('tap' in s) return str(s.tap) ? (s as Step) : bad('tap needs text');
    if ('fill' in s) return str(s.fill) && typeof s.value === 'string' ? (s as Step) : bad('fill needs selector and value');
    if ('shot' in s) return str(s.shot) ? (s as Step) : bad('shot needs a name');
    if ('doubleTap' in s) return str(s.doubleTap) ? (s as Step) : bad('doubleTap needs text');
    if ('longInput' in s) return str(s.longInput) ? (s as Step) : bad('longInput needs a selector');
    if ('offline' in s) return typeof s.offline === 'boolean' ? (s as Step) : bad('offline needs true or false');
    if ('reloadMidSave' in s) return str(s.reloadMidSave) ? (s as Step) : bad('reloadMidSave needs button text');
    if ('badInput' in s) {
      return str(s.badInput) && BAD_KINDS.includes(s.kind as BadKind) ? (s as Step) : bad(`badInput needs selector and kind in ${BAD_KINDS.join('|')}`);
    }
    return bad('unknown step type');
  });
}

const DESTRUCTIVE = /delete|remove account|erase/i;

export function badValue(kind: BadKind): string {
  switch (kind) {
    case 'empty': return '';
    case 'emoji': return `${WALK_PREFIX}\u{1F3B6}\u{1F483}\u{1F468}‍\u{1F469}‍\u{1F467}`;
    case 'script': return `${WALK_PREFIX}<script>alert(1)</script> '"; DROP TABLE x;--`;
    case 'rtl': return `${WALK_PREFIX}שלום مرحبا ‮txet`;
    case 'spaces': return `${WALK_PREFIX}    `;
  }
}

function locate(page: Page, s: { tap: string; exact?: boolean; role?: string; nth?: number }) {
  const loc = s.role
    ? page.getByRole(s.role as Parameters<Page['getByRole']>[0], { name: s.tap, exact: s.exact })
    : page.getByText(s.tap, { exact: s.exact });
  return loc.nth(s.nth ?? 0);
}

export type StepResult = { note?: string };

/** Run one step. Typed values pass assertWalkValue first (except deliberate empty). */
export async function runStep(page: Page, s: Step, shotPath: (name: string) => string): Promise<StepResult> {
  if ('goto' in s) {
    await page.goto(s.goto, { waitUntil: 'domcontentloaded' });
    recordCreated({ kind: 'url', value: page.url() });
  } else if ('tap' in s) {
    if (DESTRUCTIVE.test(s.tap) && !s.allowDestructive) throw new Error(`refusing destructive tap "${s.tap}" without allowDestructive:true`);
    await locate(page, s).click();
  } else if ('fill' in s) {
    assertWalkValue(s.value);
    await page.locator(s.fill).fill(s.value);
    recordCreated({ kind: 'typed', value: s.value });
  } else if ('shot' in s) {
    await page.screenshot({ path: shotPath(s.shot), fullPage: true });
  } else if ('doubleTap' in s) {
    if (DESTRUCTIVE.test(s.doubleTap)) throw new Error(`refusing destructive doubleTap "${s.doubleTap}"`);
    const loc = page.getByText(s.doubleTap).first();
    await Promise.all([loc.click(), loc.click({ delay: 0 }).catch(() => undefined)]);
  } else if ('longInput' in s) {
    const n = s.chars ?? 2000;
    const v = (WALK_PREFIX + 'x'.repeat(Math.max(0, n - WALK_PREFIX.length))).slice(0, Math.max(n, WALK_PREFIX.length));
    assertWalkValue(v);
    await page.locator(s.longInput).fill(v);
    recordCreated({ kind: 'typed', value: `${v.slice(0, 20)}... (${v.length} chars)` });
  } else if ('offline' in s) {
    await page.context().setOffline(s.offline);
  } else if ('reloadMidSave' in s) {
    const sel = s.reloadMidSave;
    if (DESTRUCTIVE.test(sel)) throw new Error(`refusing destructive save "${sel}"`);
    const before = await page.locator('input:not([type=hidden]), textarea').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    await page.getByText(sel).first().click({ noWaitAfter: true });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const after = await page.locator('input:not([type=hidden]), textarea').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    const kept = before.filter((v, i) => v && after[i] === v).length;
    return { note: `reloadMidSave: ${kept}/${before.filter(Boolean).length} typed values still in fields after reload` };
  } else if ('badInput' in s) {
    const v = badValue(s.kind);
    if (v) assertWalkValue(v);
    await page.locator(s.badInput).fill(v);
    if (v) recordCreated({ kind: 'typed', value: v });
  }
  return {};
}
