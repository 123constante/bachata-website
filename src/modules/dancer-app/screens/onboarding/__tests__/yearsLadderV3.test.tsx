// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => { vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'); vi.stubEnv('VITE_ENABLE_YEARS_LADDER', 'true'); });
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { stepIsSatisfied } from '../modelV3';

afterEach(async () => { await new Promise((r) => setTimeout(r, 150)); cleanup(); resetShell(); });
const NOW = new Date().getFullYear();
const BASE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], favorite_styles: ['Sensual'] } as Partial<MyDancerEdit>;
const open = (over: Partial<MyDancerEdit> = {}) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile({ ...BASE, ...over }) } });
const cont = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const row = (n: number) => document.querySelector<HTMLElement>(`[role=radio][data-n="${n}"]`)!;
const saves = (b: FakeDancerBackend) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => JSON.stringify(c.args));

describe('onboarding years step, ladder on', () => {
  it('shows the ladder, not the five bands; Continue waits for a pick', async () => {
    open({ dance_started_year: null });
    await screen.findByTestId('years-ladder');
    expect(screen.queryByTestId('onboarding-years-under-1')).toBeNull();
    expect(document.querySelectorAll('[role=radio]').length).toBe(NOW - 1950 + 1);
    expect(cont().disabled).toBe(true);
  });

  it('pick saves exactly now-N', async () => {
    const { backend } = open({ dance_started_year: null });
    await screen.findByTestId('years-ladder');
    fireEvent.click(row(12));
    expect(cont().disabled).toBe(false);
    fireEvent.click(cont());
    await waitFor(() => expect(saves(backend)).toHaveLength(1));
    expect(saves(backend)[0]).toContain(`"dance_started_year":${NOW - 12}`);
  });


  it('Back reopens on the saved row; an untouched Continue sends nothing more', async () => {
    const { backend } = open({ dance_started_year: null });
    await screen.findByTestId('years-ladder');
    fireEvent.click(row(12));
    fireEvent.click(cont());
    await waitFor(() => expect(saves(backend)).toHaveLength(1));
    await waitFor(() => expect(screen.queryByTestId('years-ladder')).toBeNull());
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('years-ladder');
    expect(row(12).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(cont());
    await waitFor(() => expect(screen.queryByTestId('years-ladder')).toBeNull());
    expect(saves(backend)).toHaveLength(1);
  });

  it('draft rule: years satisfied by a year, not a band', () => {
    const d = { roles: ['dancer'], styles: ['x'], band: 'under-1', year: null, lookingForPartner: null, partnerRole: null, hasPhoto: false } as never;
    expect(stepIsSatisfied('years', d)).toBe(false);
    expect(stepIsSatisfied('years', { ...(d as object), year: NOW - 3 } as never)).toBe(true);
  });

  it('a failed save keeps the picked year and Continue stays usable', async () => {
    const { backend } = open({ dance_started_year: null });
    await screen.findByTestId('years-ladder');
    fireEvent.click(row(7));
    backend.failNextWith('unknown');
    fireEvent.click(cont());
    await screen.findByTestId('onboarding-error');
    expect(screen.getByTestId('years-ladder')).toBeTruthy();
    expect(row(7).getAttribute('aria-checked')).toBe('true');
    expect(cont().disabled).toBe(false);
  });

  it.each([0, 1949, 2027])('junk stored year %s on resume: no crash, nothing selected, Continue disabled', async (junk) => {
    // A stored year (even junk) counts as answered, so resume skips ahead; Back from the photo step reopens it.
    open({ dance_started_year: junk, avatar_url: null });
    fireEvent.click(await screen.findByTestId('onboarding-back'));
    await screen.findByTestId('years-ladder');
    expect(document.querySelectorAll('[role=radio][aria-checked="true"]').length).toBe(0);
    expect(cont().disabled).toBe(true);
  });

  it('the Neon ladder is in its own scroll box, with no printed label or hint', async () => {
    open({ dance_started_year: null });
    await screen.findByTestId('years-ladder');
    expect(screen.getByTestId('years-ladder-scroll').contains(screen.getByTestId('years-ladder'))).toBe(true);
    expect(document.querySelector('.yl-lbl')).toBeNull();
    expect(document.querySelector('.yl-hint')).toBeNull();
    expect(document.querySelectorAll('h2').length).toBe(1);
  });
});
