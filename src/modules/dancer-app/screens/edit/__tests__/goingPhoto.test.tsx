// @vitest-environment jsdom
/**
 * The "show my photo" switch is gone from Edit (owner decision 2026-12-19: the going
 * readers show the photo for every public profile). Table over the going switch on / off:
 * no such switch on screen, and Save after editing another field sends a delta with no
 * show_going_photo key.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/goingCheckin', () => ({ get GOING_CHECKIN_ENABLED() { return h.on; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES } from '@/modules/dancer-app/api/fixtures';

afterEach(() => { cleanup(); resetShell(); h.on = true; });

describe('Edit screen: no going photo switch', () => {
  it.each([true, false])('going switch %s: no photo switch; Save sends no show_going_photo', async (on) => {
    h.on = on;
    const backend = createFakeBackend({ profile: DANCER_SHAPES.fourFieldComplete.profile! });
    renderInShell({ path: '/app/me/edit', backend });
    const bio = (await screen.findByLabelText(/about me/i, undefined, { timeout: 5000 })) as HTMLTextAreaElement;
    expect(screen.queryByRole('switch', { name: /show my photo/i })).toBeNull();
    expect(screen.queryByText(/this adds your photo/i)).toBeNull();
    fireEvent.change(bio, { target: { value: 'A changed bio' } });
    fireEvent.click(screen.getByTestId('edit-save'));
    await waitFor(() => expect(backend.calls.filter((c) => c.fn === 'saveMyDancerProfile')).toHaveLength(1));
    const args = backend.calls.find((c) => c.fn === 'saveMyDancerProfile')?.args as Record<string, unknown>;
    expect(args).toEqual({ bio: 'A changed bio' });
    expect('show_going_photo' in args).toBe(false);
  });
});
