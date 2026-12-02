// @vitest-environment jsdom
// Raffle win copy V2: pick screen, photo step and lock sheet drop their notices when the switch is on.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';

const fs = vi.hoisted(() => ({ v2: false, fixes: false }));
vi.mock('@/lib/featureFlags', () => ({
  flags: {
    get raffleWinCopyV2() { return fs.v2; },
    get raffleWinFixes() { return fs.fixes; },
    get raffleWinPolish() { return false; },
    get raffleCutout() { return false; },
  },
}));
vi.mock('@/components/account/profiles/PersonAvatar', () => ({ PersonAvatar: () => <div /> }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: vi.fn() }));

import { PickScreen } from '../pick/PickScreen';
import { PICK_INTRO } from '../pick/pickCopy';
import { PhotoStep } from '../profile/PhotoStep';
import HonestySheet from '../screens/HonestySheet';

afterEach(cleanup);
beforeEach(() => { fs.v2 = false; fs.fixes = false; });
const night = { title: 'Friday Bachata', startLocal: '2026-12-04T20:00:00', venueName: 'Bar Luna' };
const HINT = 'Once you lock it, only the organiser can change it.';
const pick = () => render(<PickScreen nights={[]} selection={null} banner={null} photoNote onSelect={vi.fn()} onLock={vi.fn()} />);
const photo = () => render(<PhotoStep value="" onChange={vi.fn()} onContinue={vi.fn()} chrome={{} as never} userId="u1" />);
const sheet = (ticked = false, nudge = false) =>
  render(<HonestySheet night={night} ticked={ticked} busy={false} nudge={nudge} onTick={vi.fn()} onConfirm={vi.fn()} onBack={vi.fn()} />);

describe.each([false, true])('raffleWinFixes %s', (fixes) => {
  it('v2 ON removes the four pieces', () => {
    fs.v2 = true; fs.fixes = fixes;
    pick();
    expect(screen.queryByText(PICK_INTRO)).toBeNull();
    expect(screen.queryByTestId('pick-photo-note')).toBeNull();
    cleanup(); photo();
    expect(screen.queryByTestId('photo-door-note')).toBeNull();
    cleanup(); sheet();
    expect(screen.queryByText(HINT)).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirm and get my QR' }).hasAttribute('aria-describedby')).toBe(false);
  });
  it('v2 ON keeps the nudge when confirm is attempted unticked', () => {
    fs.v2 = true; fs.fixes = fixes;
    sheet(false, true);
    expect(screen.getByRole('checkbox')).toBeTruthy();
    expect(screen.queryByTestId('honesty-nudge') !== null).toBe(true);
    expect(screen.getByTestId('honesty-nudge').textContent).toBe('Tick the box to confirm.');
  });
});

describe('v2 OFF', () => {
  it('shows the pieces', () => {
    fs.fixes = true;
    pick();
    expect(screen.getByText(PICK_INTRO)).toBeTruthy();
    expect(screen.getByTestId('pick-photo-note')).toBeTruthy();
    cleanup(); photo();
    expect(screen.getByTestId('photo-door-note')).toBeTruthy();
    cleanup(); sheet();
    expect(screen.getByText(HINT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirm and get my QR' }).getAttribute('aria-describedby')).toBe('honesty-hint');
    cleanup(); sheet(false, true);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and get my QR' }));
    expect(screen.getByTestId('honesty-nudge').textContent).toBe('Tick the box to confirm.');
  });
});
