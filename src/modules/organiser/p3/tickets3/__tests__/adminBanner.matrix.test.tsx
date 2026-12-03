// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TicketEditorForm, type EditorFormProps } from '../TicketEditor';
import type { TicketType } from '../../../tickets/ticketModel';

const h = vi.hoisted(() => ({ admin: { isAdmin: false, isPending: false, isError: false }, upsert: vi.fn(), rpc: vi.fn(), setStatus: vi.fn() }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => h.admin }));
vi.mock('../../tickets/promo/PromoSection', () => ({ default: () => <div data-testid="promo-mock" /> }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a),
  setTicketStatus: (...a: unknown[]) => h.setStatus(...a),
  db: () => ({ rpc: (...a: unknown[]) => h.rpc(...a) }),
}));

const type = (o: Partial<TicketType> = {}): TicketType => ({ id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 800, capacity: 80, reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'on_sale', manualSoldOut: false, ...o });
const props = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({ organiserId: 'o1', seriesId: 's1', seriesName: 'R', seriesLive: true, oneOff: false, type: type(), basePence: 800, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), dates: [], nights: [], ...o });
const tree = (o: Partial<EditorFormProps> = {}) => <QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...props(o)} /></MemoryRouter></QueryClientProvider>;
const show = (o: Partial<EditorFormProps> = {}) => render(tree(o));
const SHORT = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/;
const types = (el: HTMLElement, v: string) => fireEvent.change(el, { target: { value: v } });
const save = async () => { await act(async () => { fireEvent.click(screen.getByTestId('t-save')); }) };
const calls = () => h.rpc.mock.calls.filter((c) => c[0] === 'ticket_audit_write_v1').map((c) => c[1] as Record<string, unknown>);

beforeEach(() => {
  h.admin = { isAdmin: false, isPending: false, isError: false };
  h.upsert.mockReset().mockResolvedValue({ ok: true, id: 't1' });
  h.rpc.mockReset().mockResolvedValue({ data: 'x', error: null });
  h.setStatus.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup(); localStorage.clear();
  h.admin = { isAdmin: false, isPending: false, isError: false };
  h.upsert.mockReset().mockResolvedValue({ ok: true, id: 't1' });
  h.rpc.mockReset().mockResolvedValue({ data: 'x', error: null });
  h.setStatus.mockReset().mockResolvedValue({ ok: true });
  vi.restoreAllMocks();
});

describe('admin banner', () => {
  it('admin with no seat: exact text, class, fallback and known name', () => {
    h.admin = { isAdmin: true, isPending: false, isError: false };
    show();
    const b = screen.getByTestId('tix3-admin-banner');
    expect(b.textContent).toBe('Editing as admin for this organiser · logged');
    expect(b.className).toBe('tix3-admin');
    expect(b.getAttribute('role')).toBe('note');
    expect(b.tabIndex).toBe(-1);
    expect(b.tagName).toBe('DIV');
    expect(b.textContent).not.toMatch(SHORT);
    cleanup();
    show({ organiserName: 'Organiser B' });
    expect(screen.getByTestId('tix3-admin-banner').textContent).toBe('Editing as admin for Organiser B · logged');
  });
  it.each([['owner', false], ['manager', false], ['owner', true], [null, false]])('role %s admin %s: no banner', (role, isAdmin) => {
    h.admin = { isAdmin, isPending: false, isError: false };
    show({ role });
    expect(screen.queryByTestId('tix3-admin-banner')).toBeNull();
  });
  it('pending or error: no banner, editor usable', () => {
    h.admin = { isAdmin: false, isPending: true, isError: false }; show();
    expect(screen.queryByTestId('tix3-admin-banner')).toBeNull(); expect(screen.getByTestId('t-save')).toBeTruthy(); cleanup();
    h.admin = { isAdmin: false, isPending: false, isError: true }; show();
    expect(screen.queryByTestId('tix3-admin-banner')).toBeNull(); expect(screen.getByTestId('t-save')).toBeTruthy();
  });
  it('ended event as admin: banner, no Save, no audit', () => {
    h.admin = { isAdmin: true, isPending: false, isError: false };
    show({ readOnly: true });
    expect(screen.getByTestId('tix3-admin-banner')).toBeTruthy();
    expect(screen.queryByTestId('t-save')).toBeNull();
    expect(calls()).toHaveLength(0);
  });
  it('banner arriving late keeps typed input', () => {
    const { rerender } = show();
    const name = screen.getByTestId('t-name') as HTMLInputElement;
    types(name, 'Typed');
    h.admin = { isAdmin: true, isPending: false, isError: false };
    rerender(tree());
    expect(screen.getByTestId('tix3-admin-banner')).toBeTruthy();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
  });
  it('127 dates and a long organiser name render with the banner and no overflow class', () => {
    h.admin = { isAdmin: true, isPending: false, isError: false };
    const dates = Array.from({ length: 127 }, (_, i) => ({ id: `d${i}`, date: `2027-01-${String((i % 28) + 1).padStart(2, '0')}` })) as never;
    show({ dates, organiserName: 'A'.repeat(80) });
    expect(screen.getByTestId('tix3-admin-banner').className).toBe('tix3-admin');
  });
});

describe('audit on save', () => {
  it('new ticket: one ticket_create, ids and numbers only', async () => {
    h.upsert.mockResolvedValue({ ok: true, id: 'new1' });
    show({ type: null, basePence: 0 });
    types(screen.getByTestId('t-name'), 'VIP'); types(screen.getByTestId('t-price'), '12');
    await save();
    await waitFor(() => expect(calls()).toHaveLength(1));
    const c = calls()[0];
    expect(c).toMatchObject({ p_series: 's1', p_ticket_type: 'new1', p_order: null, p_action: 'ticket_create' });
    for (const [k, v] of Object.entries(c.p_detail as object)) { expect(k).toMatch(/^[a-z_]{1,40}$/); expect(['number', 'boolean', 'string'].includes(typeof v) || v === null).toBe(true); }
  });
  it('name only: ticket_edit, no ticket_price; price: both with pence', async () => {
    show(); types(screen.getByTestId('t-name'), 'Renamed'); await save();
    await waitFor(() => expect(calls()).toHaveLength(1));
    expect(calls()[0].p_action).toBe('ticket_edit'); cleanup(); h.rpc.mockClear(); localStorage.clear();
    show(); types(screen.getByTestId('t-price'), '9'); await save();
    await waitFor(() => expect(calls()).toHaveLength(2));
    expect(calls().map((c) => c.p_action)).toEqual(['ticket_edit', 'ticket_price']);
    expect(calls()[1].p_detail).toEqual({ price_pence: 900, was_price_pence: 800 });
  });
  it('untouched save: no audit', async () => {
    h.upsert.mockClear(); show(); await save();
    expect(h.upsert).not.toHaveBeenCalled(); expect(calls()).toHaveLength(0);
  });
  it('manager saves audit too', async () => {
    show({ role: 'manager' }); types(screen.getByTestId('t-name'), 'M'); await save();
    await waitFor(() => expect(calls()).toHaveLength(1));
  });
  it.each([['refused', () => Promise.resolve({ data: null, error: { message: 'x', code: '42501' } })], ['network', () => Promise.reject(new Error('net'))]])('audit %s: save still succeeds, one warn', async (_n, impl) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    h.rpc.mockImplementation(impl as never);
    const onBack = vi.fn();
    show({ onBack }); types(screen.getByTestId('t-name'), 'Z'); await save();
    await waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(warn.mock.calls[0][0]).toBe('ticket audit not written');
    expect(onBack).toHaveBeenCalled();
  });
  it('save failure: no audit', async () => {
    h.upsert.mockResolvedValue({ ok: false, reason: 'nope' });
    show(); types(screen.getByTestId('t-name'), 'Z'); await save();
    expect(calls()).toHaveLength(0);
  });
  it('slow audit is never awaited', async () => {
    h.rpc.mockImplementation(() => new Promise(() => {}));
    const onBack = vi.fn();
    show({ onBack }); types(screen.getByTestId('t-name'), 'Z'); await save();
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });
});
