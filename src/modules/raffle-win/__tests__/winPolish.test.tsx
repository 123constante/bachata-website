// @vitest-environment jsdom
// Raffle win polish: the polished copy is the only copy (raffleWinPolish is always on).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const flagState = vi.hoisted(() => ({ v2: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: { raffleWinPolish: true, get raffleWinCopyV2() { return flagState.v2; } } }));

import GateScreen from '../screens/GateScreen';
import WonScreen from '../screens/WonScreen';
import StatusScreen from '../screens/StatusScreen';
import { EventCard } from '../pick/EventCard';

afterEach(cleanup);
beforeEach(() => { flagState.v2 = false; });
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const ev = (posterUrl: string | null) => ({ key: 'k', title: 'Friday Bachata', venueName: 'Bar Luna', posterUrl, dates: [] }) as never;
const card = (posterUrl: string | null) =>
  render(<EventCard event={ev(posterUrl)} open={false} selection={null} onToggle={vi.fn()} onPickDate={vi.fn()} />);

describe('polished copy keeps every control', () => {
  it('gate', () => {
    wrap(<GateScreen token="t" />);
    expect(screen.getByText('Free entry · one night')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'You won a free night' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign in to claim' })).toBeTruthy();
    expect(screen.getByText('The first account to sign in keeps the prize. Do not forward this link.')).toBeTruthy();
    expect(screen.getByText('Why sign in?')).toBeTruthy();
  });
  it('won', () => {
    const onChoose = vi.fn();
    render(<WonScreen onChoose={onChoose} />);
    expect(screen.getByText('You won!')).toBeTruthy();
    expect(screen.getByText('You are signed in, so no WhatsApp needed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Choose my night' }));
    expect(onChoose).toHaveBeenCalled();
    expect(screen.getByText('Your photo is how the venue recognises you at the door.')).toBeTruthy();
    expect(screen.queryByText(/agree to your photo/)).toBeNull();
  });
  it.each(['other', 'cancel'] as const)('status %s', (kind) => {
    wrap(<StatusScreen kind={kind} />);
    expect(screen.getByRole('link', { name: 'See what is on' })).toBeTruthy();
    expect(screen.getByTestId('win-message-organiser')).toBeTruthy();
  });
  it('status none has no contact button', () => {
    wrap(<StatusScreen kind="none" />);
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
    expect(screen.queryByTestId('win-message-organiser')).toBeNull();
  });
  it('event card keeps title and venue', () => {
    card('https://x/p.jpg');
    expect(screen.getByText('Friday Bachata')).toBeTruthy();
    expect(screen.getByText('Bar Luna')).toBeTruthy();
  });
});

describe('polished controls', () => {
  it('message button is a mailto', () => {
    wrap(<StatusScreen kind="other" />);
    expect(screen.getByTestId('win-message-organiser').getAttribute('href')).toMatch(/^mailto:/);
  });
  it('flyer missing or broken shows initials', () => {
    card(null);
    expect(screen.getByTestId('pick-flyer-fallback').textContent).toBe('FB');
    cleanup();
    const { container } = card('https://x/bad.jpg');
    fireEvent.error(container.querySelector('img')!);
    expect(screen.getByTestId('pick-flyer-fallback').textContent).toBe('FB');
  });
});

describe('copy v2 on, polish on', () => {
  beforeEach(() => { flagState.v2 = true; });
  const photo = 'Your photo is how the venue recognises you at the door. Your photo and first name are also shown on the site.';
  it('gate drops kicker and sign-in line, keeps the rest', () => {
    wrap(<GateScreen token="t" />);
    expect(screen.queryByText('Free entry · one night')).toBeNull();
    expect(document.body.textContent).not.toMatch(/Sign in to claim it\./);
    expect(screen.getByText('Sealed. Sign in to open it.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign in to claim' })).toBeTruthy();
    expect(screen.getByText('The first account to sign in keeps the prize. Do not forward this link.')).toBeTruthy();
  });
  it('won drops the stub and shows the one new line once', () => {
    render(<WonScreen onChoose={vi.fn()} />);
    expect(screen.queryByText('your pick goes here')).toBeNull();
    expect(screen.queryByText('Free entry · one night')).toBeNull();
    expect(screen.queryByText(/agree to your photo/)).toBeNull();
    expect(screen.getAllByText(photo)).toHaveLength(1);
    expect(screen.getByText('You are signed in, so no WhatsApp needed.')).toBeTruthy();
  });
});
