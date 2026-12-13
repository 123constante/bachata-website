// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ send: vi.fn(), seen: [] as string[] }));
vi.mock('../../data/dates', async (orig) => ({ ...((await orig()) as object), useSendPlan: () => h.send }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useDateProgramme: () => ({ data: undefined, isPending: false }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { NightDate } from '../NightDate';
import { NightVideo } from '../NightVideo';

const Spy = () => { h.seen.push(useLocation().search); return null; };
const wsOf = (gallery: string[] = []): EventWorkspace => ({
  series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', recurrence_rule: 'FREQ=WEEKLY', removed_dates: [] },
  dates: [{ id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3, has_override: false, override_keys: [] }], gallery,
}) as unknown as EventWorkspace;

beforeEach(() => { h.send.mockReset(); h.seen.length = 0; });
afterEach(cleanup);

describe('N1 fix 1: move date keeps its feedback', () => {
  it('pins ?night= to the moved date before the write, and again for Undo', async () => {
    let release: () => void = () => {};
    h.send.mockImplementationOnce(() => new Promise((r) => { release = () => r({}); })).mockResolvedValue({});
    const w = wsOf();
    render(<MemoryRouter><NightDate ws={w} date={w.dates[0] as never} soldCount={0} /><Spy /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('md-open'));
    fireEvent.change(screen.getByTestId('md-day'), { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByTestId('md-go'));
    // still waiting on the write: the night is already pinned
    await waitFor(() => expect(h.seen[h.seen.length - 1]).toContain('night=a'));
    expect(screen.queryByTestId('md-done')).toBeNull();
    release();
    await waitFor(() => expect(screen.getByTestId('md-done')).toBeTruthy());
    h.seen.length = 0;
    fireEvent.click(screen.getByTestId('md-undo'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(2));
    expect(h.seen.some((s) => s.includes('night=a'))).toBe(true);
  });
});

describe('N1 fix 2: video scope comes from the loaded date detail', () => {
  const render2 = (own: boolean | null, gallery: string[], w: EventWorkspace) => {
    const p = { onClose: vi.fn(), onOpen: vi.fn(), onGallery: vi.fn(async () => undefined), onUsualGallery: vi.fn(async () => undefined), onVideoSaved: vi.fn(), onFlyer: vi.fn(), onBackToUsual: vi.fn() };
    render(<NightVideo ws={w} date={{ id: 'a', occurrence_date: '2026-12-18' } as never} soldCount={0} flyer={null} gallery={gallery} dateWords="Fri" changed={false} open ownGallery={own} {...p} />);
    return p;
  };
  const YT = 'https://youtu.be/abcdefghijk';
  it('detail not loaded: the sheet is not shown, so nothing can save', () => {
    render2(null, [], wsOf());
    expect(screen.queryByTestId('video-link')).toBeNull();
  });
  it('own gallery equal to the usual list still saves to this date only', async () => {
    const PH = 'https://x.test/p1.jpg';
    const p = render2(true, [PH], wsOf([PH]));
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: YT } });
    fireEvent.click(screen.getByTestId('video-add'));
    await waitFor(() => expect(p.onGallery).toHaveBeenCalled());
    expect(p.onUsualGallery).not.toHaveBeenCalled();
  });
});
