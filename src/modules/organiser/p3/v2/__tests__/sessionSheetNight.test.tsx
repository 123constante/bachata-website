// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DraftSession } from '../../../shared/programmeModel';

const rpc = vi.hoisted(() => vi.fn());
const fl = vi.hoisted(() => ({ match: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserClassInvites' ? true : k === 'organiserMatchEventPage' ? fl.match : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { SessionSheetV2 } from '../SessionSheetV2';

const row: DraftSession = { key: 's:i1', original: { series_item_id: 'i1' }, type: 'class', title: 'Salsa basics', start: '19:30', end: '20:30', levels: [], removed: false, people: [{ id: 'p1', name: 'Ana Lopez', role: 'teaching' }] } as unknown as DraftSession;
const invite = { occurrenceId: 'o1', eventName: 'Friday Social', dateLabel: 'Thursday 26 November', canForwardItem: true };
const PENDING = 'Bo Diaz';

function show(withNotRunning = true) {
  rpc.mockImplementation(async () => ({ data: [{ invite_id: 'v1', display_name: 'Bo Diaz', program_item_id: 'i1', added_session_id: null, forward: false, made_on_date: null, last_sent_at: null, expires_at: null, status: 'open' }], error: null }));
  const notRunning = withNotRunning ? { running: true, dateLabel: 'Fri 11 Dec', onToggle: vi.fn() } : undefined;
  return render(<QueryClientProvider client={new QueryClient()}><SessionSheetV2 row={row} count={2} ctx="night" dayLabel="Fri 11 Dec" invite={invite} notRunning={notRunning} onDone={vi.fn()} onRemove={vi.fn()} onClose={vi.fn()} /></QueryClientProvider>);
}
afterEach(() => { cleanup(); rpc.mockReset(); fl.match = true; });

describe('night class sheet (flag organiserMatchEventPage)', () => {
  it('flag on: invite row sits inside the teachers group', async () => {
    show();
    const grp = screen.getByTestId(/^grp-/);
    await screen.findByText(PENDING);
    expect(grp.contains(screen.getByText(PENDING))).toBe(true);
  });
  it('flag on: invite row comes before the add control', async () => {
    show();
    const grp = screen.getByTestId(/^grp-/);
    await screen.findByText(PENDING);
    const add = grp.querySelector('.pm-addbtn, .pickrow') as HTMLElement;
    expect(add).toBeTruthy();
    expect(screen.getByText(PENDING).compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('flag on: title is the type, not the class name', async () => {
    show();
    expect(document.querySelector('.ses-sheet')?.textContent).toContain('Class');
    expect(screen.queryByRole('heading', { name: 'Salsa basics' })).toBeNull();
  });
  it('flag on: no "Remove this one" when notRunning is given', async () => {
    show();
    expect(document.querySelector('.ses-quiet')).toBeNull();
    expect(document.querySelector('.ses-ghost')).toBeTruthy();
  });
  it('flag on without notRunning: Remove this one stays', () => {
    show(false);
    expect(document.querySelector('.ses-quiet')).toBeTruthy();
  });
  it('flag off: invites after the group, both buttons, class-name title', async () => {
    fl.match = false;
    show();
    const grp = screen.getByTestId(/^grp-/);
    await screen.findByText(PENDING);
    expect(grp.contains(screen.getByText(PENDING))).toBe(false);
    expect(grp.compareDocumentPosition(screen.getByText(PENDING)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((document.getElementById('ses-title') as HTMLInputElement).value).toBe('Salsa basics');
  });
});
