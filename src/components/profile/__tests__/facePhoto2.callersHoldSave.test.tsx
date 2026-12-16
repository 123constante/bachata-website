// @vitest-environment jsdom
/**
 * Brief face-photo2 s2b: with ONLY flags.facePhoto2 on (facePhoto off), the dancer callers of AvatarUpload
 * hold Save while the photo block reports busy (check running, zoom step), so the new photo is not lost.
 * Both flags off: nothing changes (Save stays live, the busy signal is not wired).
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ComponentProps, ReactNode } from 'react';

const w = vi.hoisted(() => ({ facePhoto: false, facePhoto2: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const own: Record<string, () => boolean> = { facePhoto: () => w.facePhoto, facePhoto2: () => w.facePhoto2 };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (typeof k === 'string' && own[k] ? own[k]() : Reflect.get(t, k)) }) };
});
vi.mock('@/components/profile/AvatarUpload', async (orig) => {
  const real = await orig<typeof import('@/components/profile/AvatarUpload')>();
  const Stub = ({ onChange, onBusyChange }: ComponentProps<typeof real.AvatarUpload>) => (
    <>
      <button type="button" onClick={() => { onChange('https://x.example/p.jpg'); onBusyChange?.(true); }} data-testid="stub-busy">Pick a photo</button>
      <button type="button" onClick={() => onBusyChange?.(false)} data-testid="stub-idle">Check done</button>
    </>
  );
  return { AvatarUpload: Stub };
});

import AboutYouScreen from '@/modules/organiser/claim-link/AboutYouScreen';
import { AboutStep } from '@/modules/admin-organisers/join/AboutStep';
import type { JoinPreview } from '@/modules/admin-organisers/join/joinModel';

const wrap = (ui: ReactNode) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
);
const noop = () => undefined;
const PREVIEW = { organiserName: 'Salsa Club', person: null, prefill: { firstName: 'Ana', cityId: null } } as unknown as JoinPreview;

const SCREENS = [
  { name: 'AboutYouScreen (claim link)', save: 'about-you-save',
    mount: () => wrap(<AboutYouScreen userId="u1" signInEmail={null} onSaved={noop} onSkip={noop} onBack={noop} />) },
  { name: 'AboutStep (join invite)', save: 'join-about-save',
    mount: () => wrap(<AboutStep completion={{ missing: ['avatar_url'], profileId: 'p1' }} preview={PREVIEW} linked={false} onSaved={async () => undefined} />) },
];
const saveOff = (id: string) => (screen.getByTestId(id) as HTMLButtonElement).disabled;

beforeEach(() => { w.facePhoto = false; w.facePhoto2 = true; });
afterEach(cleanup);

describe.each(SCREENS)('$name', (s) => {
  it('facePhoto2 only: Save is held while the photo is busy, live again after', async () => {
    s.mount();
    act(() => { fireEvent.click(screen.getByTestId('stub-busy')); });
    expect(saveOff(s.save)).toBe(true);
    act(() => { fireEvent.click(screen.getByTestId('stub-idle')); });
    expect(saveOff(s.save)).toBe(false);
  });

  it('both flags off: busy is not wired, Save stays live (as main)', async () => {
    w.facePhoto2 = false;
    s.mount();
    act(() => { fireEvent.click(screen.getByTestId('stub-busy')); });
    expect(saveOff(s.save)).toBe(false);
  });
});
