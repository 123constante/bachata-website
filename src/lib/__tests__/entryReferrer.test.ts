// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn((..._a: unknown[]) => Promise.resolve({ error: null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => (rpc as (...x: unknown[]) => unknown)(...a) } }));
vi.mock('@/lib/viewerSession', () => ({ getViewerSession: () => 'sess-1' }));
const mockFlags = vi.hoisted(() => ({ enableEventTracking: true, referrerCapture: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: mockFlags }));

import { captureEntryReferrer, referrerHostForTracking } from '@/lib/entryReferrer';
import { renderHook } from '@testing-library/react';
import { useRecordEventView } from '@/modules/event-page/useRecordEventView';

beforeEach(() => { window.sessionStorage.clear(); rpc.mockClear(); mockFlags.referrerCapture = false; });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const SHAPES: Array<[string, string, string | null]> = [
  ['google', 'https://www.google.com/', 'google.com'],
  ['instagram link shim, no query or email', 'https://l.instagram.com/?u=x&e=a@b.com', 'l.instagram.com'],
  ['android app', 'android-app://com.google.android.googlequicksearchbox/', 'com.google.android.googlequicksearchbox'],
  ['empty', '', null],
  ['garbage', 'not a url at all', null],
  ['own domain', 'https://www.bachatacalendar.co.uk/events', 'internal'],
  ['own subdomain', 'https://x.bachatacalendar.co.uk/', 'internal'],
  ['vercel preview', 'https://foo-abc.vercel.app/x', 'internal'],
  ['over 64 chars', 'https://' + 'a'.repeat(70) + '.com/', null],
];

describe('entryReferrer', () => {
  it.each(SHAPES)('%s', (_n, input, want) => {
    captureEntryReferrer(input);
    expect(referrerHostForTracking()).toBe(want);
  });

  it('never stores path, query or full URL', () => {
    captureEntryReferrer('https://l.instagram.com/?u=x&e=a@b.com');
    expect(window.sessionStorage.getItem('bc_entry_referrer')).toBe('l.instagram.com');
  });

  it('second call does not overwrite the first', () => {
    captureEntryReferrer('https://google.com/');
    captureEntryReferrer('https://bing.com/');
    expect(referrerHostForTracking()).toBe('google.com');
  });

  it('empty first load stores nothing, so a later call cannot invent one', () => {
    captureEntryReferrer('');
    expect(referrerHostForTracking()).toBeNull();
  });

  it('blocked sessionStorage never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => captureEntryReferrer('https://google.com/')).not.toThrow();
    expect(referrerHostForTracking()).toBeNull();
  });

  it('20+ calls cap nothing client side', () => {
    for (let i = 0; i < 25; i++) captureEntryReferrer('https://google.com/');
    expect(referrerHostForTracking()).toBe('google.com');
  });
});

describe('useRecordEventView referrer arg', () => {
  const run = () => {
    vi.useFakeTimers();
    renderHook(() => useRecordEventView('ev-1'));
    vi.advanceTimersByTime(3100);
    return rpc.mock.calls[0]?.[1];
  };
  const today = {
    p_event_id: 'ev-1',
    p_viewer_session_id: 'sess-1',
    p_source: 'public_event_page',
    p_user_agent: navigator.userAgent,
  };

  it('flag off: args deep-equal today', () => {
    captureEntryReferrer('https://google.com/');
    expect(run()).toEqual(today);
  });

  it('flag on, no referrer: args deep-equal today', () => {
    mockFlags.referrerCapture = true;
    expect(run()).toEqual(today);
  });

  it('flag on + referrer: p_referrer_host present', () => {
    mockFlags.referrerCapture = true;
    captureEntryReferrer('https://google.com/');
    expect(run()).toEqual({ ...today, p_referrer_host: 'google.com' });
  });
});
