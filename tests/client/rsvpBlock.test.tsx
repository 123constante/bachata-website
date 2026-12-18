// @vitest-environment jsdom
/**
 * Gate for the event page "Who's going" box (owner mockup v11; was design A): RsvpBlock on
 * the going module. Table-driven over every shape the brief names -- night
 * (live / ended with an end time / ended with none / cancelled / event not
 * live), going 0 / 1 / 3 / 8 / 9 / 200, person (photo / no photo / null id),
 * viewer (signed out / anonymous / each missing field / finished / going /
 * rate limited / network error) -- plus the optimistic write and its rollback,
 * the exact RPC names and payloads, and the placeholder matching the tile.
 *
 * Every case mounts the tile the way BentoPage does: lazyWithRetry inside
 * Suspense with RsvpBlockPlaceholder as the fallback. No network: rpcLoose is mocked.
 */
import { Suspense } from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true })); // these specs exercise the going surfaces
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const h = vi.hoisted(() => ({
  user: null as null | { id: string; is_anonymous?: boolean },
  rpc: null as unknown as import('vitest').Mock<Parameters<Rpc>, ReturnType<Rpc>>,
}));
h.rpc = vi.fn();

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: h.user, isLoading: false }),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string, a?: Record<string, unknown>) => h.rpc(fn, a) }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: vi.fn() }));
vi.mock('@/components/AuthPromptModal', () => ({
  AuthPromptModal: ({ open, title, description, onOpenChange, onDismiss, onBeforeNavigate }: { open: boolean; title: string; description: string; onOpenChange: (o: boolean) => void; onDismiss?: () => void; onBeforeNavigate?: () => void }) =>
    open ? (
      <div data-testid="auth-prompt">
        {`${title} | ${description}`}
        <button type="button" data-testid="auth-close" onClick={() => { onDismiss?.(); onOpenChange(false); }}>Close</button>
        <button type="button" data-testid="auth-signin" onClick={() => { onBeforeNavigate?.(); onOpenChange(false); }}>Sign in</button>
      </div>
    ) : null,
}));
vi.mock('@/modules/event-page/bento/blocks/GoingProfilePrompt', () => ({
  GoingProfilePrompt: ({ open, words, button }: { open: boolean; words: string; button: string }) =>
    open ? <div data-testid="going-profile-prompt">{`${words} | ${button}`}</div> : null,
}));

import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { ProfileGateContext } from '@/hooks/useAuth';
import { profileGateValue, type ProfileField } from '@/lib/profileCompletion';
import type { RsvpBlock } from '@/modules/event-page/bento/blocks/RsvpBlock';
import * as Block from '@/modules/event-page/bento/blocks/RsvpBlock';
import * as Placeholder from '@/modules/event-page/bento/blocks/RsvpBlockPlaceholder';
import { GOING_COPY, type GoingPerson } from '@/modules/going';
import { GOING_INTENT_KEY } from '@/modules/going/goingIntent';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';

const { RsvpBlockPlaceholder } = Placeholder;
const PUBLIC_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OCC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const FUTURE = '2099-10-29 21:00:00'; // a Thursday
const PAST = '2020-01-02 21:00:00';

const occ = (over: Partial<Record<keyof EventPageSnapshotOccurrence, unknown>> = {}) =>
  ({ occurrenceId: OCC, startsAt: FUTURE, endsAt: null, timezone: 'Europe/London', isCancelled: false, isPast: false, ...over }) as unknown as EventPageSnapshotOccurrence;

const makeLazy = () =>
  lazyWithRetry(() => import('@/modules/event-page/bento/blocks/RsvpBlock').then((m) => ({ default: m.RsvpBlock })));
const LazyBlock = makeLazy();

type Gate = { status: 'complete' | 'incomplete' | 'no_profile'; missing?: ProfileField[] } | null;

let qc: QueryClient;
let gate: Gate;
let nights: { going_count: number; people: (GoingPerson & { kind?: string })[] };
let myGoing: boolean;
let setReply: (args: { p_going: boolean }) => Promise<{ data: unknown; error: { message: string } | null }>;

const tree = (props: Partial<Parameters<typeof RsvpBlock>[0]> = {}, Lazy = LazyBlock) => {
  const inner = (
    <Suspense fallback={<RsvpBlockPlaceholder />}>
      <Lazy publicEventId={PUBLIC_ID} occurrenceId={OCC} occurrence={occ()} seriesLifecycle="live" {...props} />
    </Suspense>
  );
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/event/some-night?occurrenceId=' + OCC]}>
        {gate === null ? (
          inner
        ) : (
          <ProfileGateContext.Provider value={profileGateValue({ status: gate.status, missing: gate.missing ?? [], profileId: 'p1' })}>
            {inner}
          </ProfileGateContext.Provider>
        )}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const mount = async (props: Partial<Parameters<typeof RsvpBlock>[0]> = {}) => {
  const view = render(tree(props));
  await screen.findByTestId('rsvp-block');
  return view;
};

/** Waits until the tile has stopped loading (people read, own going read). */
const settled = () =>
  waitFor(() => {
    expect(screen.getByTestId('rsvp-block').getAttribute('data-state')).not.toBe('loading');
    expect(screen.queryByTestId('rsvp-skeleton')).toBeNull();
  });

const callsOf = (fn: string) => h.rpc.mock.calls.filter(([name]) => name === fn);
const btn = () => screen.getByTestId('rsvp-going') as HTMLButtonElement;

const NAMES = ['Ana', 'Leo', 'Mia', 'Sam', 'Kai', 'Zoe', 'Raf', 'Bea'];
const people = (n: number, over: Partial<GoingPerson> = {}): GoingPerson[] =>
  Array.from({ length: Math.min(n, 8) }, (_, i) => ({ dancer_profile_id: `d${i}`, first_name: NAMES[i], photo_url: null, ...over }));

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  h.user = { id: 'u1' };
  gate = { status: 'complete' };
  nights = { going_count: 0, people: [] };
  myGoing = false;
  setReply = async ({ p_going }) => {
    myGoing = p_going;
    nights = { going_count: nights.going_count + (p_going ? 1 : -1), people: nights.people };
    return { data: { occurrence_id: OCC, going: p_going, changed: true, going_count: nights.going_count }, error: null };
  };
  h.rpc.mockReset();
  h.rpc.mockImplementation(async (fn, args) => {
    if (fn === 'dancer_area_gate_v1') return { data: { open: true, allowed: true }, error: null };
    if (fn === 'get_nights_going_v1') {
      const ids = (args?.p_occurrence_ids as string[]) ?? [];
      return { data: ids.map((id) => ({ occurrence_id: id, ...nights })), error: null };
    }
    if (fn === 'get_nights_going_people_v1') {
      // As the server: signed out = kind only (no id, name or photo); same count and order.
      const ids = (args?.p_occurrence_ids as string[]) ?? [];
      const shown = nights.people.slice(0, (args?.p_limit as number) ?? 8).map((p) => ({ kind: 'dancer', ...p }));
      const ppl = h.user ? shown : shown.map((p) => ({ kind: p.kind, dancer_profile_id: null, first_name: null, photo_url: null }));
      return { data: ids.map((id) => ({ occurrence_id: id, going_count: nights.going_count, people: ppl })), error: null };
    }
    if (fn === 'get_my_going_v1') {
      return { data: { upcoming: myGoing ? [{ occurrence_id: OCC, is_cancelled: false }] : [], past: [] }, error: null };
    }
    if (fn === 'set_my_going_v1') return setReply(args as { p_going: boolean });
    return { data: null, error: null };
  });
});
afterEach(cleanup);

const nightsCalls = () => callsOf('get_nights_going_people_v1');

describe('the box x states (owner mockup v11)', () => {
  it('nobody yet: date only, "1st / will it be you?", I\u2019m going and the hint', async () => {
    await mount();
    await settled();
    expect(screen.getByRole('heading').textContent).toBe(Block.BOX_COPY.title);
    expect(screen.getByTestId('rsvp-night').textContent).toBe('Thursday 29 Oct');
    expect(screen.getByTestId('going-num').textContent).toBe('1st');
    expect(btn().textContent).toBe(GOING_COPY.go);
    // Round 2: the "first name shows here" line is gone.
    expect(screen.queryByTestId('rsvp-line')).toBeNull();
  });

  it('seven going: big number, five 44px faces, names line', async () => {
    nights = { going_count: 7, people: people(7) };
    await mount();
    await settled();
    expect(screen.getByTestId('going-num').textContent).toBe('7');
    expect(screen.getAllByTestId('face-initial')).toHaveLength(5);
    expect(screen.getAllByTestId('face-initial')[0].style.width).toBe('44px');
    expect(screen.getByTestId('going-names').textContent).toContain('Ana, Leo and 5 others are going');
  });

  it('tap: locked "You\u2019re going" flat label (no button, no Undo), the exact go payload, count re-read', async () => {
    nights = { going_count: 2, people: people(2) };
    await mount();
    await settled();
    fireEvent.click(btn());
    await waitFor(() => expect(screen.getByTestId('rsvp-done').textContent).toBe(Block.BOX_COPY.youreGoing));
    expect(screen.queryByTestId('rsvp-going')).toBeNull();
    expect(callsOf('set_my_going_v1')).toEqual([['set_my_going_v1', { p_occurrence_id: OCC, p_going: true }]]);
    await waitFor(() => expect(screen.getByTestId('going-num').textContent).toBe('3'));
    expect(screen.queryByText(/undo/i)).toBeNull();
  });

  it('saving: the count stays as before the tap; saved: the re-read count (owner 2026-12-18)', async () => {
    nights = { going_count: 2, people: people(2) };
    let finish: () => void = () => {};
    const done = setReply;
    setReply = (args) => new Promise((resolve) => { finish = () => resolve(done(args)); });
    await mount();
    await settled();
    fireEvent.click(btn());
    await waitFor(() => expect(screen.getByTestId('rsvp-done').textContent).toBe(Block.BOX_COPY.saving));
    expect(screen.getByTestId('going-num').textContent).toBe('2');
    expect(screen.getByTestId('going-names').textContent).toContain('Ana and Leo');
    finish();
    await waitFor(() => expect(screen.getByTestId('rsvp-done').textContent).toBe(Block.BOX_COPY.youreGoing));
    await waitFor(() => expect(screen.getByTestId('going-num').textContent).toBe('3'));
  });

  it('already going: no untick is ever sent from the box', async () => {
    myGoing = true;
    nights = { going_count: 1, people: people(1) };
    await mount();
    await settled();
    expect(screen.getByTestId('rsvp-done').getAttribute('role')).toBe('status');
    fireEvent.click(screen.getByTestId('rsvp-done'));
    expect(callsOf('set_my_going_v1').filter(([, a]) => a?.p_going === false)).toHaveLength(0);
    expect(callsOf('set_my_going_v1')).toHaveLength(0);
  });

  it('ended and went: "Who went" with "You went"', async () => {
    myGoing = true;
    nights = { going_count: 3, people: people(3) };
    await mount({ occurrence: occ({ startsAt: PAST }) });
    await settled();
    expect(screen.getByRole('heading').textContent).toBe(Block.BOX_COPY.titlePast);
    expect(screen.getByTestId('rsvp-done').textContent).toBe(Block.BOX_COPY.youWent);
  });

  it('cancelled: "had said they were going" and the cancelled line, no button', async () => {
    nights = { going_count: 2, people: people(2) };
    await mount({ occurrence: occ({ isCancelled: true }) });
    await settled();
    expect(screen.getByTestId('going-sub').textContent).toBe(Block.BOX_COPY.hadSaid);
    expect(screen.getByTestId('rsvp-line').textContent).toBe(GOING_COPY.cancelled);
    expect(screen.queryByTestId('rsvp-going')).toBeNull();
  });

  it('paused: no button, "isn\u2019t taking names"', async () => {
    await mount({ seriesLifecycle: 'paused' });
    await settled();
    expect(screen.queryByTestId('rsvp-going')).toBeNull();
    expect(screen.getByTestId('rsvp-line').textContent).toBe(GOING_COPY.notLive);
  });

  // Round 2: every viewer sees the same plain button; the reason lives in the pop-up it opens.
  it.each([
    ['signed out', null, null, 'auth-prompt'],
    ['guest', { id: 'u1', is_anonymous: true }, null, 'auth-prompt'],
    ['no profile', { id: 'u1' }, { status: 'no_profile' as const }, 'going-profile-prompt'],
    ['unfinished', { id: 'u1' }, { status: 'incomplete' as const, missing: ['dance_role' as ProfileField] }, 'going-profile-prompt'],
  ])('%s: plain I\u2019m going; the tap opens the reason pop-up and saves nothing', async (_n, user, g, popup) => {
    h.user = user;
    gate = g;
    await mount();
    await settled();
    expect(btn().textContent).toBe(GOING_COPY.go);
    fireEvent.click(btn());
    await screen.findByTestId(popup);
    expect(callsOf('set_my_going_v1')).toEqual([]);
    expect(window.localStorage.getItem(GOING_INTENT_KEY)).toBeNull();
  });

  it('signed out: closing the pop-up (X or Continue browsing) stores no intent and saves nothing', async () => {
    h.user = null;
    gate = null;
    await mount();
    await settled();
    fireEvent.click(btn());
    fireEvent.click(await screen.findByTestId('auth-close'));
    await waitFor(() => expect(screen.queryByTestId('auth-prompt')).toBeNull());
    expect(window.localStorage.getItem(GOING_INTENT_KEY)).toBeNull();
    expect(callsOf('set_my_going_v1')).toEqual([]);
  });

  it('signed out: the intent is stored only when Sign in is tapped', async () => {
    h.user = null;
    gate = null;
    await mount();
    await settled();
    fireEvent.click(btn());
    expect(window.localStorage.getItem(GOING_INTENT_KEY)).toBeNull();
    fireEvent.click(await screen.findByTestId('auth-signin'));
    expect(window.localStorage.getItem(GOING_INTENT_KEY)).toContain(OCC);
  });

  it('save failed: rolls back, says why, I\u2019m going stays', async () => {
    setReply = async () => ({ data: null, error: { message: 'Failed to fetch' } });
    await mount();
    await settled();
    fireEvent.click(btn());
    await waitFor(() => expect(screen.getByTestId('rsvp-line').textContent).toBe(GOING_COPY.network));
    expect(btn().disabled).toBe(false);
    expect(screen.getByTestId('going-num').textContent).toBe('1st');
  });

  it('list load failed: says so with Try again; I\u2019m going stays usable', async () => {
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation(async (fn, a) => (fn === 'get_nights_going_people_v1' ? { data: null, error: { message: 'boom' } } : base(fn, a)));
    await mount();
    await waitFor(() => expect(screen.getAllByTestId('rsvp-line')[0].textContent).toContain(GOING_COPY.peopleLoadFailed));
    expect(btn().disabled).toBe(false);
  });

  it('no night on the page: no box', async () => {
    const { container } = render(tree({ occurrenceId: null }));
    await waitFor(() => expect(screen.queryByTestId('rsvp-placeholder')).toBeNull());
    expect(container.querySelector('[data-testid="rsvp-block"]')).toBeNull();
  });
});

describe('the faces sheet (going faces C)', () => {
  const kinds = (n: number) => people(n).map((p, i) => ({ ...p, kind: i === 2 ? 'initial' : 'dancer', dancer_profile_id: i === 2 ? null : p.dancer_profile_id }));

  it('reads ONLY get_nights_going_people_v1 (never the old count) and shows its going_count', async () => {
    nights = { going_count: 12, people: people(8) };
    await mount();
    await settled();
    expect(screen.getByTestId('going-num').textContent).toBe('12');
    expect(callsOf('get_nights_going_v1')).toHaveLength(0);
    expect(nightsCalls().length).toBeGreaterThan(0);
  });

  it('signed in: opens from the faces, asks for 200, links a dancer, an initial opens nothing', async () => {
    nights = { going_count: 3, people: kinds(3) };
    await mount();
    await settled();
    fireEvent.click(screen.getByTestId('going-faces'));
    const sheet = await screen.findByTestId('going-sheet');
    await waitFor(() => expect(nightsCalls().some(([, a]) => a?.p_limit === 200)).toBe(true));
    expect(screen.queryByTestId('sheet-gate')).toBeNull();
    const links = sheet.querySelectorAll('[data-testid="sheet-person-link"]');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toContain('d0');
    expect([...sheet.querySelectorAll('[data-testid="sheet-name"]')].map((n) => n.textContent)).toEqual(['Ana', 'Leo', 'Mia']);
    const { emitProfileView } = await import('@/lib/profileViewEmit');
    fireEvent.click(links[0]);
    expect(emitProfileView).toHaveBeenCalledWith(expect.objectContaining({ personId: 'd0', profileType: 'dancer' }));
  });

  it('signed in: an initial face shows the no-page note and does not navigate', async () => {
    nights = { going_count: 3, people: kinds(3) };
    await mount();
    await settled();
    fireEvent.click(screen.getByTestId('going-faces'));
    const sheet = await screen.findByTestId('going-sheet');
    const initial = sheet.querySelector('[data-testid="sheet-person"]') as HTMLButtonElement;
    expect(initial.tagName).toBe('BUTTON');
    expect(initial.getAttribute('href')).toBeNull();
    fireEvent.click(initial);
    expect(screen.getByTestId('sheet-toast')).toBeTruthy();
  });

  it('signed out: no real name anywhere, names blurred, sheet shows the gate with Google and WhatsApp', async () => {
    h.user = null;
    gate = null;
    nights = { going_count: 7, people: people(7) };
    const { container } = await mount();
    await settled();
    const html = container.innerHTML;
    for (const n of ['Mia', 'Sam', 'Kai', 'Zoe', 'Raf']) expect(html).not.toContain(n);
    expect(screen.getAllByTestId('going-name-blurred')).toHaveLength(2);
    expect(screen.getByTestId('going-faces').getAttribute('aria-label')).toBe('7 people are going. See all');
    fireEvent.click(screen.getByTestId('going-faces'));
    await screen.findByTestId('going-sheet');
    expect(screen.getByTestId('gate-google').textContent).toBe('Continue with Google');
    expect(screen.getByTestId('gate-whatsapp').textContent).toBe('Continue with WhatsApp');
    expect(screen.queryAllByTestId('sheet-name')).toHaveLength(0);
    expect(nightsCalls().some(([, a]) => a?.p_limit === 200)).toBe(false);
  });

  it.each(['sheet-close', 'sheet-scrim'])('signed out: %s closes the sheet, page as before', async (id) => {
    h.user = null;
    gate = null;
    nights = { going_count: 2, people: people(2) };
    await mount();
    await settled();
    fireEvent.click(screen.getByTestId('going-faces'));
    await screen.findByTestId('going-sheet');
    fireEvent.click(screen.getByTestId(id));
    await waitFor(() => expect(screen.queryByTestId('going-sheet')).toBeNull());
    expect(screen.getByTestId('going-num').textContent).toBe('2');
  });

  it('back (popstate) closes the sheet', async () => {
    nights = { going_count: 2, people: people(2) };
    await mount();
    await settled();
    fireEvent.click(screen.getByTestId('going-faces'));
    await screen.findByTestId('going-sheet');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByTestId('going-sheet')).toBeNull());
  });

  it('cancelled night: no faces, no See all, no button', async () => {
    nights = { going_count: 4, people: people(4) };
    await mount({ occurrence: occ({ isCancelled: true }) });
    await settled();
    expect(screen.queryByTestId('going-faces')).toBeNull();
    expect(screen.queryByTestId('rsvp-going')).toBeNull();
    expect(screen.getByTestId('going-sub').textContent).toBe(Block.BOX_COPY.hadSaid);
  });
});

describe('the placeholder', () => {
  it('shows the box\u2019s loading look until the lazy chunk lands', async () => {
    render(tree({}, makeLazy()));
    expect(screen.getByTestId('rsvp-placeholder')).toBeTruthy();
    await screen.findByTestId('rsvp-block');
  });

  it('is the box copied: same classes, colours and words', () => {
    expect(Placeholder.PLACEHOLDER_TITLE_CLASS).toBe(Block.BOX_TITLE_CLASS);
    expect(Placeholder.PLACEHOLDER_TITLE_COLOR).toBe(Block.BOX_TITLE_COLOR);
    expect(Placeholder.PLACEHOLDER_BODY_CLASS).toBe(Block.BOX_CLASS);
    expect(Placeholder.PLACEHOLDER_BODY_STYLE).toEqual(Block.BOX_STYLE);
    expect(Placeholder.PLACEHOLDER_NIGHT_CLASS).toBe(Block.NIGHT_CLASS);
    expect(Placeholder.PLACEHOLDER_SKELETON_COLOR).toBe(Block.SKELETON_COLOR);
    expect(Placeholder.PLACEHOLDER_WORDS).toEqual({ title: Block.BOX_COPY.title, label: Block.BOX_COPY.label });
  });

  it('imports nothing but the switch (a shared import would split the event route chunk)', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/modules/event-page/bento/blocks/RsvpBlockPlaceholder.tsx'), 'utf8');
    const imports = [...src.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
    expect(imports.sort()).toEqual(['@/lib/goingCheckin', 'react']);
  });
});
