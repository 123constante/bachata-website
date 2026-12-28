// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, mockFlags } = vi.hoisted(() => ({
  rpc: vi.fn(),
  mockFlags: { enableEventTracking: true },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: mockFlags }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: () => Promise.resolve({ rpc }),
}));

import { listenHomeTaps, recordHomeTap, resetHomeTapsForTests } from '@/lib/homeTaps';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const kindsSent = () => rpc.mock.calls.map((c) => (c[1] as { p_kind: string }).p_kind);
const setWebdriver = (value: boolean) =>
  Object.defineProperty(navigator, 'webdriver', { value, configurable: true });

beforeEach(() => {
  resetHomeTapsForTests();
  rpc.mockReset();
  rpc.mockResolvedValue({ error: null });
  mockFlags.enableEventTracking = true;
  setWebdriver(false);
});
afterEach(() => {
  document.body.innerHTML = '';
});

describe('recordHomeTap', () => {
  it('sends a kind once per page load, with the user agent', async () => {
    recordHomeTap('event_row');
    recordHomeTap('event_row');
    recordHomeTap('event_row');
    await settle();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('record_home_tap_v1', {
      p_kind: 'event_row',
      p_user_agent: navigator.userAgent,
    });
  });

  it('still sends a second kind', async () => {
    recordHomeTap('open');
    recordHomeTap('near_me');
    await settle();
    expect(kindsSent()).toEqual(['open', 'near_me']);
  });

  it('sends nothing under webdriver', async () => {
    setWebdriver(true);
    recordHomeTap('open');
    await settle();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('sends nothing when event tracking is off', async () => {
    mockFlags.enableEventTracking = false;
    recordHomeTap('open');
    await settle();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('swallows a rejected rpc', async () => {
    rpc.mockRejectedValue(new Error('offline'));
    expect(() => recordHomeTap('map_card')).not.toThrow();
    await settle();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe('listenHomeTaps', () => {
  const mount = () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<a data-home-tap="map_card"><span id="inner">x</span></a>' +
      '<b data-home-tap="nope" id="unknown">y</b><i id="outside">z</i>';
    document.body.appendChild(root);
    return { root, click: (id: string) => root.querySelector<HTMLElement>(`#${id}`)!.click() };
  };

  it('sends the marked kind for a click on a child of the marker', async () => {
    const { root, click } = mount();
    listenHomeTaps(root);
    click('inner');
    await settle();
    expect(kindsSent()).toEqual(['map_card']);
  });

  it('ignores an unknown value and a click outside any marker', async () => {
    const { root, click } = mount();
    listenHomeTaps(root);
    click('unknown');
    click('outside');
    await settle();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('stops listening once removed', async () => {
    const { root, click } = mount();
    listenHomeTaps(root)();
    click('inner');
    await settle();
    expect(rpc).not.toHaveBeenCalled();
  });
});
