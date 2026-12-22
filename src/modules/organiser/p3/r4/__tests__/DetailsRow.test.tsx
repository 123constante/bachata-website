// @vitest-environment jsdom
/**
 * Page-details brief, job 2, Part B: Home's "N details missing" row. One missing list (pageDetails), read from
 * the shown page's own row; one prompt at a time; hidden for every case the brief names; a save lowers the count
 * with no reload; the tap lands on /organisers/<page>#complete-your-page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const own = vi.fn();
const status = vi.fn();
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/profile/organiserPublicProfile', () => ({
  ownOrganiserEntityQueryKey: (id: string | undefined) => ['own-organiser-entity', id],
  fetchOwnOrganiserEntity: (id: string) => own(id),
}));
vi.mock('../../onboarding/statusQuery', () => ({
  onboardingStatusKey: (u: string | undefined) => ['p3-ob-status', 'all', u],
  fetchOnboardingStatus: () => status(),
}));

import { DetailsRow, type DetailsPage } from '../DetailsRow';
import { GRACE_HIDE_KEY } from '../../onboarding/graceModel';
import { londonTodayKey } from '@/lib/londonDate';

const ID = '33333333-3333-4333-8333-333333333333';
const PAGE: NonNullable<DetailsPage> = { id: ID, slug: 'ritmo-latino', role: 'owner', lifecycle_status: 'live' };
const EMPTY = { id: ID, name: 'Ritmo', avatar_url: null, bio: null, socials: null, city_id: null, instagram: null, website: null, organisation_category: null, founded_year: null };
const FULL = { ...EMPTY, avatar_url: 'https://x/a.webp', bio: 'We dance.', instagram: 'https://instagram.com/ritmo', website: 'https://ritmo.co.uk', founded_year: 2015 };
const DONE_STATUS = { complete: true, is_admin: false, person: { missing: [] }, organisers: [{ id: ID, complete: true, missing: [] }] };
const LEFT_STATUS = { complete: false, is_admin: false, person: { missing: [] }, organisers: [{ id: ID, complete: false, missing: ['city', 'photo'] }] };

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.hash}</p>;
}
function setup(page: DetailsPage = PAGE, answersShown = false) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/p3/home']}>
        <Routes>
          <Route path="/p3/home" element={<DetailsRow page={page} answersShown={answersShown} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return qc;
}
const row = () => screen.findByTestId('details-row');
/** Lets every read answer, then checks that no row was drawn. */
async function expectNoRow() {
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect(screen.queryByTestId('details-row')).toBeNull();
}

beforeEach(() => {
  own.mockReset();
  status.mockReset();
  status.mockResolvedValue(DONE_STATUS);
  window.localStorage.clear();
});
afterEach(cleanup);

describe('the row: count, names and bar from the one list', () => {
  it.each([
    ['most missing', EMPTY, '5 details missing', 'Organisation logo, Year started, Instagram, Website, About', 0],
    ['many missing', { ...EMPTY, instagram: 'https://instagram.com/ritmo' }, '4 details missing', null, 1],
    ['one missing', { ...FULL, bio: null }, '1 detail missing', 'About', 4],
    ['one plus website', { ...FULL, bio: null, website: null }, '2 details missing', null, 3],
  ])('%s', async (_n, entity, words, names, done) => {
    own.mockResolvedValue(entity);
    setup();
    const r = await row();
    expect(r.querySelector('b')!.textContent).toBe(words);
    if (names) expect(r.querySelector('.pd-row-names')!.textContent).toBe(names);
    const bar = r.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe(String(done));
    expect(bar.getAttribute('aria-valuemax')).toBe('5');
  });

  it('reads the page the dashboard is showing', async () => {
    own.mockResolvedValue(EMPTY);
    setup();
    await row();
    expect(own).toHaveBeenCalledWith(ID);
  });
});

describe('hidden', () => {
  it.each<[string, () => void, DetailsPage, boolean]>([
    ['all filled', () => own.mockResolvedValue(FULL), PAGE, false],
    ['only Website missing', () => own.mockResolvedValue({ ...FULL, website: null }), PAGE, false],
    ['the read fails', () => own.mockRejectedValue(new Error('boom')), PAGE, false],
    ['no row comes back', () => own.mockResolvedValue(null), PAGE, false],
    ['"N answers left" shows', () => own.mockResolvedValue(EMPTY), PAGE, true],
    ['"N things left" shows', () => { own.mockResolvedValue(EMPTY); status.mockResolvedValue(LEFT_STATUS); }, PAGE, false],
    ['door role', () => own.mockResolvedValue(EMPTY), { ...PAGE, role: 'door' }, false],
    ['viewer role', () => own.mockResolvedValue(EMPTY), { ...PAGE, role: 'viewer' }, false],
    ['draft page', () => own.mockResolvedValue(EMPTY), { ...PAGE, lifecycle_status: 'draft' }, false],
    ['pending page', () => own.mockResolvedValue(EMPTY), { ...PAGE, lifecycle_status: 'pending_review' }, false],
    ['archived page', () => own.mockResolvedValue(EMPTY), { ...PAGE, lifecycle_status: 'archived' }, false],
    ['rejected page', () => own.mockResolvedValue(EMPTY), { ...PAGE, lifecycle_status: 'rejected' }, false],
    ['no page', () => own.mockResolvedValue(EMPTY), null, false],
  ])('%s', async (_n, arrange, page, answers) => {
    arrange();
    setup(page, answers);
    await expectNoRow();
  });

  it('door and viewer roles read nothing', async () => {
    setup({ ...PAGE, role: 'door' });
    await expectNoRow();
    expect(own).not.toHaveBeenCalled();
  });

  it('nothing while loading', async () => {
    own.mockReturnValue(new Promise(() => {}));
    setup();
    await expectNoRow();
  });

  it('a things-left banner hidden for today does not hold the row back', async () => {
    window.localStorage.setItem(GRACE_HIDE_KEY, londonTodayKey());
    own.mockResolvedValue(EMPTY);
    status.mockResolvedValue(LEFT_STATUS);
    setup();
    expect(await row()).toBeTruthy();
  });

  it('a failed status read draws no banner, so the row shows', async () => {
    own.mockResolvedValue(EMPTY);
    status.mockRejectedValue(new Error('boom'));
    setup();
    expect(await row()).toBeTruthy();
  });
});

describe('a save and the tap', () => {
  it('a one-tap Save (which refreshes the own-page key) lowers the count with no reload', async () => {
    own.mockResolvedValue({ ...FULL, bio: null, founded_year: null });
    const qc = setup();
    expect((await row()).querySelector('b')!.textContent).toBe('2 details missing');
    own.mockResolvedValue({ ...FULL, bio: null });
    await act(async () => { await qc.invalidateQueries({ queryKey: ['own-organiser-entity', ID] }); });
    await waitFor(() => expect(screen.getByTestId('details-row').querySelector('b')!.textContent).toBe('1 detail missing'));
  });

  it('opens the public page at the card (slug)', async () => {
    own.mockResolvedValue(EMPTY);
    setup();
    fireEvent.click(await row());
    expect(screen.getByTestId('where').textContent).toBe('/organisers/ritmo-latino#complete-your-page');
  });

  it('opens the public page at the card (id when there is no slug)', async () => {
    own.mockResolvedValue(EMPTY);
    setup({ ...PAGE, slug: null });
    fireEvent.click(await row());
    expect(screen.getByTestId('where').textContent).toBe(`/organisers/${ID}#complete-your-page`);
  });
});
