// @vitest-environment jsdom
// Raffle win fixes B: combined dead-end screen, WhatsApp help, no signed-in pill, photo notice.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const flagState = vi.hoisted(() => ({ fixes: false, polish: false }));
vi.mock('@/lib/featureFlags', () => ({
  flags: {
    get raffleWinFixes() { return flagState.fixes; },
    get raffleWinPolish() { return flagState.polish; },
    get raffleCutout() { return false; },
  },
}));
vi.mock('@/components/account/profiles/PersonAvatar', () => ({ PersonAvatar: () => <div /> }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: vi.fn() }));

import WonScreen from '../screens/WonScreen';
import StatusScreen from '../screens/StatusScreen';
import { PhotoStep } from '../profile/PhotoStep';

afterEach(cleanup);
beforeEach(() => { flagState.fixes = false; flagState.polish = false; });
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const photo = (value: string) =>
  render(<PhotoStep value={value} onChange={vi.fn()} onContinue={vi.fn()} chrome={{} as never} userId="u" />);

describe('flag OFF = today', () => {
  it('cancel/other keep mailto with polish on and no WhatsApp', () => {
    flagState.polish = true;
    for (const kind of ['cancel', 'other'] as const) {
      wrap(<StatusScreen kind={kind} />);
      expect(screen.getByTestId('win-message-organiser').getAttribute('href')).toMatch(/^mailto:/);
      expect(screen.queryByTestId('win-message-whatsapp')).toBeNull();
      expect(screen.getByRole('link', { name: 'See what is on' })).toBeTruthy();
      cleanup();
    }
  });
  it('cancel keeps old copy', () => {
    wrap(<StatusScreen kind="cancel" />);
    expect(screen.getByText('This link is no longer valid')).toBeTruthy();
  });
  it('won pill present', () => {
    render(<WonScreen onChoose={vi.fn()} />);
    expect(screen.getByText('You are signed in, so no WhatsApp needed.')).toBeTruthy();
  });
  it('photo step has no note', () => {
    photo('');
    expect(screen.queryByTestId('photo-door-note')).toBeNull();
  });
});

describe('flag ON', () => {
  beforeEach(() => { flagState.fixes = true; flagState.polish = true; });
  it('cancel shows the combined dead end', () => {
    wrap(<StatusScreen kind="cancel" />);
    expect(screen.getByRole('heading', { name: 'This link can’t be used' })).toBeTruthy();
    expect(screen.getByText(/It may be incomplete, already used or cancelled/)).toBeTruthy();
    expect(screen.getByTestId('win-go-dashboard').getAttribute('href')).toBe('/app/home');
    expect(screen.getByTestId('win-message-whatsapp').getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(screen.queryByRole('link', { name: 'See what is on' })).toBeNull();
    expect(document.body.innerHTML).not.toContain('mailto:');
  });
  it('other keeps Already claimed + WhatsApp + See what is on, no mailto', () => {
    flagState.polish = false;
    wrap(<StatusScreen kind="other" />);
    expect(screen.getByText('Already claimed')).toBeTruthy();
    expect(screen.getByTestId('win-message-whatsapp').getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(screen.getByRole('link', { name: 'See what is on' })).toBeTruthy();
    expect(document.body.innerHTML).not.toContain('mailto:');
  });
  it('none and error unchanged', () => {
    wrap(<StatusScreen kind="none" />);
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
    expect(screen.queryByTestId('win-message-whatsapp')).toBeNull();
    cleanup();
    wrap(<StatusScreen kind="error" />);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByTestId('win-message-whatsapp')).toBeNull();
  });
  it('won has no pill', () => {
    render(<WonScreen onChoose={vi.fn()} />);
    expect(screen.getByText('You won!')).toBeTruthy();
    expect(screen.queryByText('You are signed in, so no WhatsApp needed.')).toBeNull();
  });
  it('photo note shows with and without a photo', () => {
    photo('');
    expect(screen.getByTestId('photo-door-note')).toBeTruthy();
    cleanup();
    photo('https://x/p.jpg');
    expect(screen.getByTestId('photo-door-note')).toBeTruthy();
  });
});
