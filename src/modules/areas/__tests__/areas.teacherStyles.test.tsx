// @vitest-environment jsdom
/** Teacher styles tick list on real data shapes (P469): the page, the wizard step, the P3 sign-up step, the public box. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), user: { id: 'u1' } as { id: string } | null, guard: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...((await orig()) as object), useAuth: () => ({ user: h.user, authStatus: 'ready', isLoading: false }) }));
vi.mock('../shared/leaveGuard', async (orig) => ({ ...((await orig()) as object), useLeaveGuard: (on: boolean) => h.guard(on) }));

import TeacherProfilePage from '../teacher/TeacherProfilePage';
import { teacherWizardSteps } from '../teacher/wizardSteps';
import { diffPatch } from '../shared/roleModel';
import { STYLE_NAMES, styleGroups, stylesFromDancer, tidyStyles } from '../shared/teachingStyles';
import { PersonScreens } from '@/modules/organiser/p3/onboarding/PersonFlow';
import { STY_ALL, STY_FEW, commandFor, heldFrom, type PersonCommand } from '@/modules/organiser/p3/onboarding/personModel';
import { styleFamilies } from '@/modules/person-page/restore/DancerCards';

type Res = { data: unknown; error: { message: string } | null };
const ok = (data: unknown): Res => ({ data, error: null });
const fail = (message: string): Res => ({ data: null, error: { message } });
const dancer = (favorite_styles: unknown) => ok({ profile_id: 'd1', favorite_styles });
let stored: unknown;
let dancerAnswer: Res | Promise<Res>;
let saveFails: string | null;

beforeEach(() => {
  sessionStorage.clear();
  h.user = { id: 'u1' };
  h.guard.mockReset();
  stored = [];
  dancerAnswer = dancer(['Bachata Sensual', 'Bachata Tradicional', 'Salsa On1', 'Salsa On2', 'ghghg']);
  saveFails = null;
  h.rpc.mockReset().mockImplementation(async (fn: string, args?: { p_role: string; p_patch: Record<string, unknown> }) => {
    const row = () => ({ role: 'teacher', person_id: 'p1', details: { years_teaching: 6, teaching_styles: stored } });
    if (fn === 'my_dancer_edit_v1') return dancerAnswer;
    if (fn === 'my_role_details_v1') return ok(row());
    if (fn === 'my_roles_v1') return ok([{ role: 'teacher', active: true, complete: false }]);
    if (fn === 'save_my_role_v1') {
      if (saveFails) return fail(saveFails);
      stored = args!.p_patch.teaching_styles ?? stored;
      return ok({ ...row(), changed: true, changed_keys: Object.keys(args!.p_patch) });
    }
    return fail(`Could not find the function public.${fn}`);
  });
});
afterEach(cleanup);

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={['/details/styles']}>{ui}</MemoryRouter></QueryClientProvider>);
/** The styles have their own screen. */
const StylesRow = () => <Routes><Route path="/details/:row?" element={<TeacherProfilePage />} /></Routes>;
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const ticks = () => [...screen.getByRole('group', { name: /^(Dance styles|Styles you teach)$/ }).querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent);
const chip = (name: string) => screen.getByRole('button', { name });
const save = () => screen.getByTestId('save') as HTMLButtonElement;
const note = () => screen.queryByText('Ticked from your dancer profile. Untick any you do not teach, then save.');
const lastGuard = () => h.guard.mock.calls.at(-1)?.[0];
async function openPage() {
  wrap(<StylesRow />);
  await screen.findByRole('group', { name: 'Dance styles' });
  await settle();
}
const PRE = ['Bachata sensual', 'Dominican bachata (Traditional)', 'Salsa'];

describe('teacher page', () => {
  it('1 + 3: no saved styles: dancer styles ticked with the note, no leave warning, nothing stored until Save', async () => {
    await openPage();
    expect(ticks()).toEqual(PRE);
    expect(note()).toBeTruthy();
    expect(lastGuard()).toBe(false);
    expect(calls('save_my_role_v1')).toHaveLength(0);
    fireEvent.click(save());
    await waitFor(() => expect(calls('save_my_role_v1')).toHaveLength(1));
    expect(calls('save_my_role_v1')[0][1]).toEqual({ p_role: 'teacher', p_patch: { teaching_styles: ['Bachata sensual', 'Dominican bachata', 'Salsa'] } });
  });

  it.each([
    ['2: listed names', ['Moderna'], ['Moderna']],
    ['4: old spelling', ['Traditional'], ['Dominican bachata (Traditional)']],
    ['4: old and new spelling together, once', ['Dominican bachata', 'Traditional'], ['Dominican bachata (Traditional)']],
    ['5: typed name kept', ['Cha cha cha', 'Bachata'], ['Cha cha cha', 'Bachata']],
  ])('saved styles, %s: exactly those ticked, no note, untouched sends nothing', async (_n, held, want) => {
    stored = held;
    await openPage();
    expect(ticks()).toEqual(want);
    expect(note()).toBeNull();
    expect(save().disabled).toBe(true);
    expect(lastGuard()).toBe(false);
  });

  it.each([
    ['no styles', () => dancer([])],
    ['null styles', () => dancer(null)],
    ['only unknown styles', () => dancer(['ghghg', 'Urban Kiz', 'Bachata'])],
  ])('dancer read %s: no pre-tick, no note, no error, the form works', async (_n, answer) => {
    dancerAnswer = answer();
    await openPage();
    expect(ticks()).toEqual([]);
    expect(note()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(chip('Urban'));
    expect(ticks()).toEqual(['Urban']);
    expect(save().disabled).toBe(false);
  });

  // One form over both reads: without the dancer profile it could save over answers it never saw, so it waits.
  it.each([
    ['no_profile', () => fail('no_profile'), 'blocked'],
    ['area_closed', () => fail('area_closed'), 'error'],
    ['no signal', () => fail('Failed to fetch'), 'error'],
    ['still loading', () => new Promise<Res>(() => {}), null],
  ])('dancer read %s: no form to fill in', async (_n, answer, state) => {
    dancerAnswer = answer();
    wrap(<StylesRow />);
    if (state) await screen.findByTestId(state);
    else await screen.findByLabelText('Loading your Teacher details');
    await settle();
    expect(screen.queryByTestId('save')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Dance styles' })).toBeNull();
  });

  it('signed out: no dancer read', async () => {
    h.user = null;
    wrap(<StylesRow />);
    await settle();
    expect(calls('my_dancer_edit_v1')).toHaveLength(0);
  });

  it('a slow dancer read: the form opens with it, once, and a tick of your own then counts', async () => {
    let arrive!: (r: Res) => void;
    dancerAnswer = new Promise<Res>((r) => { arrive = r; });
    wrap(<StylesRow />);
    await settle();
    expect(screen.queryByTestId('save')).toBeNull();
    await act(async () => { arrive(dancer(['Bachata Sensual'])); });
    await screen.findByRole('group', { name: 'Dance styles' });
    expect(calls('my_dancer_edit_v1')).toHaveLength(1);
    expect(ticks()).toEqual(['Bachata sensual']);
    expect(note()).toBeTruthy();
    fireEvent.click(chip('Urban'));
    expect(ticks()).toEqual(['Bachata sensual', 'Urban']);
    expect(lastGuard()).toBe(true);
  });

  it('a failed save keeps every tick and the typed text', async () => {
    saveFails = 'Failed to fetch';
    await openPage();
    fireEvent.click(chip('Urban'));
    const box = screen.getByLabelText('Add your own style') as HTMLInputElement;
    fireEvent.change(box, { target: { value: 'Cha cha cha' } });
    fireEvent.click(save());
    await waitFor(() => expect(calls('save_my_role_v1')).toHaveLength(1));
    await settle();
    expect(ticks()).toEqual(['Bachata sensual', 'Dominican bachata (Traditional)', 'Urban', 'Salsa']);
    expect(box.value).toBe('Cha cha cha');
  });
});

describe('wizard step', () => {
  it('pre-ticks from the dancer profile and Continue sends them', async () => {
    const step = teacherWizardSteps.find((s) => s.field === 'teaching_styles')!;
    const onAnswer = vi.fn();
    wrap(<step.Component field={step.field} value={[]} required={false} saving={false} error={null} onAnswer={onAnswer} onSkip={vi.fn()} />);
    await waitFor(() => expect(ticks()).toEqual(PRE));
    fireEvent.click(screen.getByTestId('step-continue'));
    expect(onAnswer).toHaveBeenCalledWith(['Bachata sensual', 'Dominican bachata', 'Salsa']);
  });
});

describe('rules', () => {
  const patch = (held: unknown, now: string[]) => diffPatch('teacher', { teaching_styles: held }, { teaching_styles: now });
  it('diffPatch tidies both sides; unticking everything saves empty', () => {
    expect(patch(['Traditional'], ['Traditional'])).toEqual({});
    expect(patch(['Traditional'], ['Dominican bachata'])).toEqual({});
    expect(patch(['Traditional', 'Brazilian Zouk'], ['Traditional', 'Brazilian Zouk', 'Urban'])).toEqual({ teaching_styles: ['Dominican bachata', 'Zouk', 'Urban'] });
    expect(patch(['Traditional'], [])).toEqual({ teaching_styles: [] });
  });
  it('old spellings, any letter case, count as the listed style', () => {
    expect(tidyStyles(['DOMINICAN', 'traditional', ' Sensual ', 'brazilianzouk', 'Brazilian Zouk', 'bachata INFLUENCE', 'moderna', 'constructor'])).toEqual(['Dominican bachata', 'Bachata sensual', 'Zouk', 'Influence', 'Moderna', 'constructor']);
  });
  it('dancer styles map onto the list; unknown ones are not guessed', () => {
    expect(stylesFromDancer(['Bachata Moderna', 'Brazilian Zouk', 'Men Styling', 'Salsa On2', 'Tarraxo', 'Bachata'])).toEqual(['Moderna', 'Zouk', 'Men styling', 'Salsa']);
  });
  it.each([...STYLE_NAMES])('6: %s saves, reloads and shows publicly in its group', (name) => {
    const sent = patch([], [name]).teaching_styles as string[];
    expect(sent).toEqual([name]);
    expect(patch(sent, sent)).toEqual({});
    const group = styleGroups([]).find((g) => g.options.includes(name))!.name;
    expect(styleFamilies(sent).map((f) => f.family)).toEqual([group === 'Class skills' ? 'Skills' : group]);
  });
});

describe('7: P3 sign-up step', () => {
  const held = (teaching_styles: string[], favorite_styles: string[]) =>
    heldFrom({ dancer: { favorite_styles }, intent: { roles: ['teacher'], declined: [] }, teacher: { teaching_styles }, bio: null });
  function openStep(from: ReturnType<typeof held>) {
    const sent: PersonCommand[] = [];
    wrap(<PersonScreens held={from} organiser={null} userId="u1" writes={{ run: async (c) => { sent.push(c); }, skipAbout: vi.fn() }} theme="light" onExit={vi.fn()} onDone={vi.fn()} initialStep="styles" />);
    return sent;
  }
  const pressed = () => [...screen.getByTestId('p3-ob-styles').querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent);
  const next = () => act(async () => { fireEvent.click(screen.getByTestId('p3-ob-continue')); });

  it('offers the same names as the teacher page', () => {
    expect(STY_ALL).toEqual(styleGroups([]).flatMap((g) => g.options));
    expect(STY_FEW.every((s) => STY_ALL.includes(s))).toBe(true);
  });
  it('pre-ticks the draft, never held, and Next saves the pre-ticks', async () => {
    const from = held([], ['Bachata Sensual', 'Bachata Tradicional']);
    expect(from.styles).toEqual([]);
    const sent = openStep(from);
    expect(pressed()).toEqual(['Bachata sensual', 'Dominican bachata']);
    await next();
    expect(sent).toEqual([{ kind: 'teacher', patch: { teaching_styles: ['Bachata sensual', 'Dominican bachata'] } }]);
  });
  it('stored styles: tidied, no pre-tick, Next untouched sends nothing', async () => {
    const from = held(['Traditional', 'Dominican bachata'], ['Zouk']);
    const sent = openStep(from);
    expect(pressed()).toEqual(['Dominican bachata']);
    await next();
    expect(sent).toEqual([]);
    expect(commandFor('styles', from, from)).toBeNull();
  });
});
