import type { Page } from '@playwright/test';
import { assertWalkValue, recordCreated, WALK_PREFIX } from './walkGuard';

export type BadKind = 'empty' | 'emoji' | 'script' | 'rtl' | 'spaces';
export type Step =
  | { goto: string }
  | { tap: string; exact?: boolean; role?: string; nth?: number; row?: string }
  | { fill: string; value: string }
  | { shot: string }
  | { doubleTap: string; row?: string }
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
    if ('allowDestructive' in s) return bad('allowDestructive is not supported (no deletes in v1)');
    if ('row' in s && (typeof s.row !== 'string' || !s.row.startsWith(WALK_PREFIX))) return bad(`row must be a string starting with "${WALK_PREFIX}"`);
    if ('goto' in s) {
      if (!str(s.goto)) return bad('goto needs a path');
      try { assertGotoPath(s.goto as string); } catch (e) { return bad((e as Error).message); }
      return s as Step;
    }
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

const DESTRUCTIVE = /delete|remove|erase|cancel\s+(event|order|ticket|booking)|refund|archive|unpublish|clear|discard|close account|void|deactivate|disconnect/i;

/** Throws if ANY of the given texts (element text, aria-label, step text) looks destructive. */
export function assertNotDestructive(...texts: Array<string | null | undefined>): void {
  for (const t of texts) {
    if (t && DESTRUCTIVE.test(t)) throw new Error(`refusing destructive tap on "${t.trim().slice(0, 60)}"`);
  }
}

/** goto accepts only a same-origin path: starts with one `/`, no `//`, no scheme, no backslash. */
export function assertGotoPath(p: string): void {
  if (typeof p !== 'string' || !/^\/(?![/\\])/.test(p) || /^[a-z][a-z0-9+.-]*:/i.test(p) || p.includes('\\')) {
    throw new Error(`goto needs a path starting with a single "/" (no scheme, no "//"): ${JSON.stringify(p)}`);
  }
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f\s@]|%2f|%5c/i.test(p) || p.split(/[/?#]/).includes('..')) {
    throw new Error(`goto path has a control char, whitespace, "@", encoded slash or ".." segment: ${JSON.stringify(p)}`);
  }
}

export function badValue(kind: BadKind): string {
  switch (kind) {
    case 'empty': return '';
    case 'emoji': return `${WALK_PREFIX}\u{1F3B6}\u{1F483}\u{1F468}‍\u{1F469}‍\u{1F467}`;
    case 'script': return `${WALK_PREFIX}<script>alert(1)</script> '"; DROP TABLE x;--`;
    case 'rtl': return `${WALK_PREFIX}שלום مرحبا ‮txet`;
    case 'spaces': return `${WALK_PREFIX}    `;
  }
}

function locate(page: Page, s: { tap: string; exact?: boolean; role?: string; nth?: number; row?: string }) {
  if (s.row !== undefined) assertWalkValue(s.row);
  const scope = s.row === undefined ? page : page.locator('li, tr, [role=row], article').filter({ hasText: s.row }).first();
  const loc = s.role
    ? scope.getByRole(s.role as Parameters<Page['getByRole']>[0], { name: s.tap, exact: s.exact })
    : scope.getByText(s.tap, { exact: s.exact });
  return loc.nth(s.nth ?? 0);
}

/** Resolve the element, then refuse on its OWN text and aria-label (not just the step text). */
async function guardedClickTarget(loc: ReturnType<typeof locate>, stepText: string) {
  assertNotDestructive(stepText);
  const [text, aria] = await Promise.all([loc.innerText().catch(() => ''), loc.getAttribute('aria-label').catch(() => null)]);
  assertNotDestructive(text, aria);
}

export type StepResult = { note?: string };

/**
 * Run one step. Typed values pass assertWalkValue first (except badInput kind
 * `empty`, which is logged). A tap/doubleTap with no `row` is only safe because
 * the signed-in account is the walk account (assertTestAccount); give `row`
 * ("WALK ...") to scope the tap to a row of walk data.
 */
export async function runStep(page: Page, s: Step, shotPath: (name: string) => string): Promise<StepResult> {
  if ('goto' in s) {
    assertGotoPath(s.goto);
    await page.goto(s.goto, { waitUntil: 'domcontentloaded' });
    recordCreated({ kind: 'url', value: page.url() });
  } else if ('tap' in s) {
    const loc = locate(page, s);
    await guardedClickTarget(loc, s.tap);
    await loc.click();
  } else if ('fill' in s) {
    assertWalkValue(s.value);
    await page.locator(s.fill).fill(s.value);
    recordCreated({ kind: 'typed', value: s.value });
  } else if ('shot' in s) {
    await page.screenshot({ path: shotPath(s.shot), fullPage: true });
  } else if ('doubleTap' in s) {
    const loc = locate(page, { tap: s.doubleTap, row: s.row });
    await guardedClickTarget(loc, s.doubleTap);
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
    assertNotDestructive(sel);
    const before = await page.locator('input:not([type=hidden]), textarea').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    await page.getByText(sel).first().click({ noWaitAfter: true });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const after = await page.locator('input:not([type=hidden]), textarea').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    const kept = before.filter((v, i) => v && after[i] === v).length;
    return { note: `reloadMidSave: ${kept}/${before.filter(Boolean).length} typed values still in fields after reload` };
  } else if ('badInput' in s) {
    const v = badValue(s.kind);
    if (s.kind !== 'empty') assertWalkValue(v);
    await page.locator(s.badInput).fill(v);
    recordCreated(s.kind === 'empty' ? { kind: 'empty', value: `(empty) ${s.badInput}` } : { kind: 'typed', value: v });
  }
  return {};
}
