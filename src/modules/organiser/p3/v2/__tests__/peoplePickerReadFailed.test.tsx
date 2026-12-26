// @vitest-environment jsdom
// B92: a failed or paused people read is not "No one found", and offers no invite row.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ search: vi.fn(), browse: vi.fn(), all: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/lib/featureFlags', () => ({
  flags: new Proxy({}, { get: (_t, k) => k === 'organiserPickerList' || k === 'organiserMatchEventPage' }),
}));
vi.mock('../../../dates/peoplePicker', async (orig) => ({
  ...(await orig<typeof import('../../../dates/peoplePicker')>()),
  searchPickerRows: h.search, browsePickerRows: h.browse,
}));
vi.mock('../../../dates/teacherList', async (orig) => ({
  ...(await orig<typeof import('../../../dates/teacherList')>()),
  fetchAllTeacherRows: h.all,
}));
import { PeoplePickerScreen } from '../PeoplePickerScreen';

const ana = [{ id: 'p1', name: 'Ana Lopez', sublabel: 'Teacher', avatarUrl: null }];
const mount = (role: 'teaching' | 'djing', look?: 'match') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PeoplePickerScreen role={role} look={look} onIds={new Set()} onPick={vi.fn()} onBack={vi.fn()} onInvite={vi.fn()} />
  </QueryClientProvider>);
const type = (v: string) => fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: v } });
const input = () => screen.getByLabelText('Search by name') as HTMLInputElement;
const calm = () => {
  expect(screen.queryByText('No one found for that name.')).toBeNull();
  expect(screen.queryByTestId('picker-invite-row')).toBeNull();
};
const retry = () => fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

beforeEach(() => {
  h.search.mockReset().mockResolvedValue(ana);
  h.browse.mockReset().mockResolvedValue(ana);
  h.all.mockReset().mockResolvedValue(ana);
});
afterEach(() => { cleanup(); onlineManager.setOnline(true); });

describe('people picker, a failed read', () => {
  for (const look of [undefined, 'match'] as const) {
    it(`search (${look ?? 'plain'} look): says so, keeps the typed name, Try again brings the people`, async () => {
      h.search.mockRejectedValueOnce(new Error('down'));
      mount('teaching', look);
      type('Ana');
      expect(await screen.findByTestId('picker-failed')).toBeTruthy();
      calm();
      expect(input().value).toBe('Ana');
      retry();
      expect(await screen.findByText('Ana Lopez')).toBeTruthy();
      expect(screen.queryByTestId('picker-failed')).toBeNull();
      expect(screen.getByTestId('picker-invite-row')).toBeTruthy();
    });
  }
  it('search with no signal: says so', async () => {
    mount('teaching');
    onlineManager.setOnline(false);
    type('Zed Quinn');
    expect(await screen.findByTestId('picker-failed')).toBeTruthy();
    calm();
  });
  it('the teacher list failed: says so, Try again brings it', async () => {
    h.all.mockRejectedValueOnce(new Error('down'));
    mount('teaching');
    expect(await screen.findByTestId('picker-failed')).toBeTruthy();
    retry();
    expect(await screen.findByText('Ana Lopez')).toBeTruthy();
  });
  it('the DJ browse list failed: says so, Try again brings it', async () => {
    h.browse.mockRejectedValueOnce(new Error('down'));
    mount('djing', 'match');
    expect(await screen.findByTestId('picker-failed')).toBeTruthy();
    calm();
    retry();
    expect(await screen.findByText('Ana Lopez')).toBeTruthy();
  });
});
