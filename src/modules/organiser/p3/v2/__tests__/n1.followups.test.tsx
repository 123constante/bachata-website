// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('../../data/dates', async (orig) => ({ ...((await orig()) as object), useSendPlan: () => h.send }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useDateProgramme: () => ({ data: undefined, isPending: false }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { NightVideo } from '../NightVideo';

const wsOf = (gallery: string[] = []): EventWorkspace => ({
  series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', recurrence_rule: 'FREQ=WEEKLY', removed_dates: [] },
  dates: [{ id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3, has_override: false, override_keys: [] }], gallery,
}) as unknown as EventWorkspace;

beforeEach(() => { h.send.mockReset(); });
afterEach(cleanup);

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
