/**
 * S1-W1: the server switch `organiser_new_rules` (organiser_new_rules_on_v1) and the ONE "things left" list.
 *
 * Every screen that shows a count reads it through graceStatusFrom (Home banner, You row, page line "To finish",
 * gate sheet, Join Done) or reviewStatusFrom (Review). Rows: switch OFF / ON x person list x page list x role x
 * pages. Asserts: every screen shows the SAME number for the same page; OFF equals main's output exactly (main's two
 * mappings are frozen below); ON counts the page's own list only; a failed switch read fails the whole read (never a
 * guessed number), and the switch is asked once per status read.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), from: vi.fn(), auth: {} } }));

const { graceStatusFrom, onboardingLeft, thingsLeft, toFinish, graceShown } = await import('../graceModel');
const { reviewStatusFrom, reviewCopy } = await import('../pageModel');
const { gateView } = await import('../gateModel');
const { readOnboardingStatus, fetchOnboardingStatus } = await import('../statusQuery');

// ---- main's two mappings, frozen (origin/main 168fe39): the OFF snapshot ---------------------------------------
const codes = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
type Raw = { complete?: unknown; is_admin?: unknown; person?: { missing?: unknown }; organisers?: Array<Record<string, unknown>>; new_rules?: unknown };
function mainGrace(raw: Raw, id: string | null) {
  const orgs = raw.organisers ?? [];
  const page = id !== null ? orgs.find((o) => o?.id === id) : orgs.find((o) => o?.complete !== true && codes(o?.missing).length > 0) ?? orgs[0];
  const missing = [...new Set([...codes(raw.person?.missing), ...codes(page?.missing)])];
  return { complete: raw.complete === true, isAdmin: raw.is_admin === true, left: missing.length, missing, firstId: typeof page?.id === 'string' ? page.id : null, firstName: typeof page?.name === 'string' ? page.name : '' };
}
function mainReview(raw: Raw, id: string) {
  const org = (raw.organisers ?? []).find((o) => o.id === id);
  if (!org) return null;
  const about = (org.about ?? {}) as { done?: unknown; skipped?: unknown };
  return { missing: [...codes(raw.person?.missing), ...codes(org.missing)], isAdmin: raw.is_admin === true, lifecycle: typeof org.lifecycle === 'string' ? org.lifecycle : '', about: { done: about.done === true, skipped: about.skipped === true } };
}

// ---- the shapes (prod survey 2026-12-10: 76 owner/manager pairs, 26 people, OFF org codes are org_* + contact only,
// one manager on 49 pages; the server under ON asks org_name + contact_confirm, org_city after admin A1) -----------
const PERSON = { none: [] as string[], eight: ['first_name', 'city', 'dance_role', 'photo', 'nationality', 'languages', 'instagram', 'teach_answer'] };
const PAGE = { none: [] as string[], contact: ['contact_confirm'], cityContact: ['org_city', 'contact_confirm'], nameCityContact: ['org_name', 'org_city', 'contact_confirm'] };
const ROLES = ['owner', 'manager', 'admin'] as const;
const PAGES = [1, 47] as const;

function statusOf(person: string[], page: string[], role: (typeof ROLES)[number], pages: number, newRules: boolean | undefined): Raw {
  // The shown page is the LAST listed; every other page has 2 codes, so a screen counting another page is caught.
  const organisers = Array.from({ length: pages }, (_, i) => {
    const shown = i === pages - 1;
    const m = shown ? page : ['org_logo', 'contact_confirm'];
    return { id: `p${i}`, name: `Page ${i}`, role: role === 'admin' ? 'owner' : role, lifecycle: 'draft', complete: (newRules ? m : [...person, ...m]).length === 0, missing: m, about: { done: false, skipped: false } };
  });
  const allDone = organisers.every((o) => o.complete);
  const raw: Raw = { complete: allDone, is_admin: role === 'admin', person: { missing: person }, organisers };
  if (newRules !== undefined) raw.new_rules = newRules;
  return raw;
}

type Row = { sw: 'off' | 'on' | 'absent'; person: keyof typeof PERSON; page: keyof typeof PAGE; role: (typeof ROLES)[number]; pages: number };
const ROWS: Row[] = (['off', 'on', 'absent'] as const).flatMap((sw) => (Object.keys(PERSON) as Array<keyof typeof PERSON>).flatMap((person) =>
  (Object.keys(PAGE) as Array<keyof typeof PAGE>).flatMap((page) => ROLES.flatMap((role) => PAGES.map((pages) => ({ sw, person, page, role, pages }))))));

const name = (r: Row) => `switch ${r.sw}, person ${r.person}, page ${r.page}, ${r.role}, ${r.pages} page(s)`;

/** Every screen's number for the shown page, through the code each screen calls (file:line in the PR body). */
function screens(raw: Raw, id: string) {
  const g = graceStatusFrom(raw, id);
  const n = onboardingLeft(g);
  const gate = gateView(raw, id);
  const rs = reviewStatusFrom(raw, id);
  return {
    banner: graceShown(g, null, 'today') ? thingsLeft(n) : null, // GraceBanner.tsx:36,67
    you: n > 0 ? toFinish(n) : null, // YouScreen.tsx:121 -> youRows.ts toFinish
    joinDone: n, // JoinPage.tsx:187-188
    gate: gate.kind === 'left' ? gate.count : gate.kind, // GateSheet -> gateModel.ts:40-46
    review: rs ? reviewCopy(rs, true).title : null, // OnboardingFlow.tsx:165
    reviewLeft: rs ? rs.missing.length : null,
  };
}

describe('switchList: one list per page, the switch read once', () => {
  it.each(ROWS.map((r) => [name(r), r] as const))('%s', (_n, r) => {
    const raw = statusOf(PERSON[r.person], PAGE[r.page], r.role, r.pages, r.sw === 'absent' ? undefined : r.sw === 'on');
    const id = `p${r.pages - 1}`;
    const s = screens(raw, id);
    const expected = r.sw === 'on' ? [...PAGE[r.page]] : [...new Set([...PERSON[r.person], ...PAGE[r.page]])];

    // The page's list, as Review shows it (admins included: Review lists rows, the gate never holds an admin).
    expect(s.reviewLeft).toBe(expected.length);
    if (r.role === 'admin') {
      expect([s.banner, s.you, s.joinDone, s.gate]).toEqual([null, null, 0, 'admin']);
      return;
    }
    // Same number on every screen for the same page.
    const n = expected.length;
    expect(s.joinDone).toBe(n);
    expect(s.banner).toBe(n > 0 ? thingsLeft(n) : null);
    expect(s.you).toBe(n > 0 ? toFinish(n) : null);
    expect(s.gate).toBe(n > 0 ? thingsLeft(n) : 'unknown');
    expect(s.review).toBe(n > 0 ? thingsLeft(n) : 'All set');
    // ON: no personal code ever reaches a list.
    if (r.sw === 'on') expect(graceStatusFrom(raw, id)?.missing.some((c) => PERSON.eight.includes(c))).toBe(false);
  });

  it.each(ROWS.filter((r) => r.sw !== 'on').map((r) => [name(r), r] as const))('OFF equals main exactly: %s', (_n, r) => {
    const raw = statusOf(PERSON[r.person], PAGE[r.page], r.role, r.pages, r.sw === 'absent' ? undefined : false);
    for (const id of [`p${r.pages - 1}`, 'p0', null, 'not-listed']) expect(graceStatusFrom(raw, id)).toEqual(mainGrace(raw, id));
    for (const id of [`p${r.pages - 1}`, 'p0', 'not-listed']) expect(reviewStatusFrom(raw, id)).toEqual(mainReview(raw, id));
  });

  it('ON, top-level complete false (another page unfinished) and the shown page done: every screen says 0, never a stale count', () => {
    const raw = statusOf(PERSON.eight, PAGE.none, 'owner', 47, true);
    expect(raw.complete).toBe(false);
    const s = screens(raw, 'p46');
    expect([s.banner, s.you, s.joinDone, s.gate, s.review]).toEqual([null, null, 0, 'unknown', 'All set']);
  });
});

describe('statusQuery: the switch is asked once per read; a failed read never shows a number', () => {
  const STATUS = statusOf(PERSON.eight, PAGE.contact, 'owner', 1, undefined);
  const answer = (sw: { data: unknown; error: { message: string } | null }, st = { data: STATUS as unknown, error: null as { message: string } | null }) =>
    h.rpc.mockImplementation(async (fn: string) => (fn === 'organiser_new_rules_on_v1' ? sw : fn === 'organiser_onboarding_status_v1' ? st : { data: null, error: { message: 'unexpected' } }));
  beforeEach(() => h.rpc.mockReset());

  it.each([[true], [false]])('switch %s rides on the status object, one call each', async (on) => {
    answer({ data: on, error: null });
    const raw = await fetchOnboardingStatus();
    expect((raw as Raw).new_rules).toBe(on);
    expect(h.rpc.mock.calls.map((c) => c[0]).sort()).toEqual(['organiser_new_rules_on_v1', 'organiser_onboarding_status_v1']);
    expect(onboardingLeft(graceStatusFrom(raw, 'p0'))).toBe(on ? 1 : 9);
  });

  it('one page (pageApi status) passes the id and reads the switch too', async () => {
    answer({ data: true, error: null });
    const raw = await readOnboardingStatus({ p_organiser_id: 'p0' });
    expect(h.rpc).toHaveBeenCalledWith('organiser_onboarding_status_v1', { p_organiser_id: 'p0' });
    expect(reviewStatusFrom(raw, 'p0')?.missing).toEqual(['contact_confirm']);
  });

  it.each([
    ['switch read fails', { data: null, error: { message: 'boom' } }, undefined],
    ['switch answers no boolean', { data: [], error: null }, undefined],
    ['status read fails', { data: false, error: null }, { data: null, error: { message: 'boom' } }],
  ] as const)('%s: the whole read fails (banner hidden, Review "That didn\'t load")', async (_n, sw, st) => {
    answer(sw, st);
    await expect(fetchOnboardingStatus()).rejects.toThrow();
    // The screens then have no data: the banner hides, the gate shows its "unknown" state, never a guessed count.
    expect(graceShown(graceStatusFrom(undefined), null, 'today')).toBe(false);
    expect(gateView(undefined, 'p0').kind).toBe('unknown');
  });
});
