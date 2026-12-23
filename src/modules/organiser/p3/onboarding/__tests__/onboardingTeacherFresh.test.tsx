// @vitest-environment jsdom
// Review r2 B1b: on /account/p3/start the styles step must seed from a fresh teacher read, never a cached
// row, or the dancer pre-ticks are saved over the stored styles.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(), from: vi.fn() } }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'sam@example.com' } }) }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({ SIGN_OUT_FAILED: 'failed', useSignOutToHome: () => ({ signOutToHome: vi.fn(async () => 'ok'), busy: false }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: { organisers: [{ id: 'o1' }] }, isPending: false, isError: false, refetch: vi.fn() }) }));

import OnboardingFlow from '../OnboardingFlow';
import { REAL_GO_LIVE, type PageReads, type PageWrites } from '../pageApi';
import type { PersonReads, PersonWrites } from '../personApi';
import type { PersonCommand } from '../personModel';

const PAGE = { name: 'Leeds Nights', city: 'Leeds', socials: {}, instagram: 'ln', website: 'https://ln.com', organisation_category: 'Promoter', avatar_url: 'https://img/l.png' };
const STATUS = { v: 1, is_admin: false, person: { complete: false, missing: [] }, organisers: [{ id: 'o1', name: PAGE.name, role: 'owner', lifecycle: 'draft', complete: false, missing: ['teach_styles'], about: { done: false, skipped: false } }] };

function world() {
  const w = { stored: [] as string[], fail: false, delay: 0, sent: [] as PersonCommand[] };
  const reads: PageReads = {
    page: async () => PAGE,
    phone: async () => '+447700900123',
    status: async () => STATUS,
    findPages: async () => [],
    cities: async () => [],
  };
  const writes: PageWrites = { run: vi.fn(async () => undefined), create: vi.fn(async () => 'o1'), claim: vi.fn(async () => undefined), ask: vi.fn(async () => undefined), rename: vi.fn(async () => undefined) };
  const personReads: PersonReads = {
    dancer: async () => ({ first_name: 'Sam', avatar_url: 'https://img/a.jpg', dance_role: 'Follower', nationality: 'GB', languages: ['English'], favorite_styles: ['Sensual'] }),
    intent: async () => ({ roles: ['teacher'], declined: [] }),
    teacher: async () => {
      if (w.delay) await new Promise((r) => setTimeout(r, w.delay));
      if (w.fail) throw new Error('offline');
      return { teaching_styles: w.stored, levels_taught: ['Advanced'] };
    },
    organiser: async () => ({ id: 'o1', name: PAGE.name, bio: '', category: 'Promoter', city: 'Leeds' }),
  };
  const personWrites: PersonWrites = {
    run: async (cmd) => {
      w.sent.push(cmd);
      if (cmd.kind === 'teacher' && cmd.patch.teaching_styles) w.stored = cmd.patch.teaching_styles as string[];
    },
    skipAbout: async () => {},
  };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  const visit = (at: string) =>
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/account/p3/start?o=o1&at=${at}`]}>
          <OnboardingFlow reads={reads} writes={writes} personReads={personReads} personWrites={personWrites} goLive={REAL_GO_LIVE} organiserDetail upload={async () => 'x'} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  return { w, qc, visit };
}

const shownStep = () => screen.getByTestId('p3-ob-shell').getAttribute('data-screen');
const onStep = (s: string) => waitFor(() => expect(shownStep()).toBe(s));
const click = (id: string) => act(async () => { fireEvent.click(screen.getByTestId(id)); });
const ticked = (s: string) => screen.queryByTestId(`p3-ob-styles-${s}`)?.getAttribute('aria-pressed') === 'true';
const swapToUrban = async () => {
  await click('p3-ob-styles-Bachata sensual');
  await click('p3-ob-styles-Urban');
  await click('p3-ob-continue');
};
const expectSavedStyles = async (w: { stored: string[]; sent: PersonCommand[] }) => {
  expect(ticked('Urban')).toBe(true);
  expect(ticked('Bachata sensual')).toBe(false);
  w.sent.length = 0;
  await click('p3-ob-continue');
  expect(w.sent).toEqual([]);
  expect(w.stored).toEqual(['Urban']);
};

afterEach(cleanup);

describe('/account/p3/start seeds styles from the saved value, never an old teacher row', () => {
  it('on a second visit', async () => {
    const { w, visit } = world();
    const first = visit('styles');
    await onStep('styles');
    expect(ticked('Bachata sensual')).toBe(true);
    await swapToUrban();
    await onStep('years');
    first.unmount();

    visit('styles');
    await onStep('styles');
    await expectSavedStyles(w);
  });

  it('when the step is reopened from Review in the same visit', async () => {
    const { w, visit } = world();
    visit('review');
    await onStep('review');
    await click('p3-ob-review-teach_styles');
    await onStep('styles');
    w.delay = 100; // the row is reopened before the read that follows the save has landed
    await swapToUrban();
    await onStep('review');

    await click('p3-ob-review-teach_styles');
    await onStep('styles');
    await expectSavedStyles(w);
  });

  it('shows the read-fail screen, not the cached row, when the fresh read fails; Try again recovers', async () => {
    const { w, visit } = world();
    const first = visit('styles');
    await onStep('styles');
    first.unmount();

    w.fail = true;
    w.stored = ['Urban'];
    visit('styles');
    await onStep('person-error');
    w.fail = false;
    await click('p3-ob-retry');
    await onStep('styles');
    await expectSavedStyles(w);
  });

  it('keeps what the person is typing when a later teacher read fails', async () => {
    const { w, qc, visit } = world();
    visit('name');
    await onStep('name');
    fireEvent.change(screen.getByTestId('p3-ob-name'), { target: { value: 'Samira' } });
    w.fail = true;
    await act(async () => { await qc.invalidateQueries({ queryKey: ['p3-ob', 'teacher'] }); });
    expect(shownStep()).toBe('name');
    expect((screen.getByTestId('p3-ob-name') as HTMLInputElement).value).toBe('Samira');
  });
});
