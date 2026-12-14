// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DraftSession } from '../../../shared/programmeModel';

const rpc = vi.hoisted(() => vi.fn());
const on = vi.hoisted(() => ({ match: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserClassInvites' ? true : k === 'organiserMatchEventPage' ? on.match : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { SessionSheetV2 } from '../SessionSheetV2';
import type { ClassInvite } from '../ClassInvites';

const inv = (name: string, id: string): ClassInvite => ({ invite_id: id, display_name: name, program_item_id: 'i1', added_session_id: null, forward: false, made_on_date: null, last_sent_at: null, expires_at: null, status: 'open' });
const person = (id: string, name: string) => ({ id, name, role: 'teaching', removed: false }) as unknown as NonNullable<DraftSession['people']>[number];
const row = (people: DraftSession['people']): DraftSession => ({ key: 's:i1', original: { series_item_id: 'i1' }, type: 'class', title: 'Beginners', start: '19:30', end: '20:30', levels: [], removed: false, people });

function show(people: DraftSession['people'], list: ClassInvite[]) {
  rpc.mockImplementation(async (fn: string) => (fn === 'organiser_class_invite_list_v1' ? { data: list, error: null } : { data: [{ profile_id: 'p-sofia', link_sent_at: null }], error: null }));
  render(<QueryClientProvider client={new QueryClient()}><SessionSheetV2 row={row(people)} count={2} ctx="night" dayLabel="x"
    invite={{ occurrenceId: 'o1', eventName: 'Fridays', dateLabel: 'Fri 11 Dec', canForwardItem: true }} onDone={vi.fn()} onRemove={vi.fn()} onClose={vi.fn()} /></QueryClientProvider>);
}
const count = (n: string) => document.body.textContent?.match(new RegExp(n, 'g'))?.length ?? 0;
afterEach(() => { cleanup(); rpc.mockReset(); on.match = true; });

describe('one teacher row', () => {
  it('a session person with an open invite is drawn once, with Invited, Resend and Remove', async () => {
    show([person('p-marco', 'Marco'), person('p-sofia', 'Sofia')], [inv('Marco', 'v1')]);
    expect(await screen.findByText('Invited, not joined yet')).toBeTruthy();
    expect(count('Marco')).toBe(1);
    expect(screen.getAllByText('Resend')).toHaveLength(1);
    expect(screen.getByText('Sofia')).toBeTruthy();
    expect(await screen.findByText('Profile not claimed yet')).toBeTruthy();
  });
  it('an invite for somebody who is not a session person still shows; no "None yet" above it', async () => {
    show([], [inv('Marco', 'v1')]);
    expect(await screen.findByText('Invited, not joined yet')).toBeTruthy();
    expect(screen.queryByText('None yet')).toBeNull();
  });
  it('flag off: unchanged (invite chip and person both still drawn)', async () => {
    on.match = false;
    show([person('p-marco', 'Marco')], [inv('Marco', 'v1')]);
    expect(await screen.findByText('Invited, not joined yet')).toBeTruthy();
    expect(count('Marco')).toBe(2);
  });
});
