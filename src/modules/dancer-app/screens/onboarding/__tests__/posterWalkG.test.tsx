// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { vi } from 'vitest';
import { PosterBio, PosterName, PosterPhoto } from '../PosterSteps';
import { RolesCardV3 } from '../stepsV3';

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});

const profile = { first_name: 'Amara' } as never;
const frame = { card: { name: 'Amara', line: '' }, count: '1 of 7' };
const name = (error: string | null) => render(<PosterName profile={profile} busy={false} error={error} onSubmit={() => {}} draftUser={null} frame={frame} />);

afterEach(cleanup);
describe('walk fixes G', () => {
  it('a save error shows the WhatsApp button and Try again', () => {
    name('Could not save.');
    expect(screen.getByText('Message us on WhatsApp').getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(screen.getByTestId('onboarding-continue').textContent).toBe('Try again');
  });
  it('no error keeps Continue and no WhatsApp button', () => {
    name(null);
    expect(screen.queryByText('Message us on WhatsApp')).toBeNull();
    expect(screen.getByTestId('onboarding-continue').textContent).toBe('Continue');
  });
  it('the bad-link line has no WhatsApp button', () => {
    render(<PosterBio bio="" link="x" onBio={() => {}} onLink={() => {}} badLink onSkip={() => {}} onContinue={() => {}} />);
    expect(screen.queryByText('Message us on WhatsApp')).toBeNull();
    expect(screen.getByTestId('onboarding-finish').textContent).toBe('Finish');
  });
  it('a validation error (plain) has no WhatsApp button and no Try again', () => {
    render(<PosterName profile={profile} busy={false} error="Display name must be 1 to 40 characters." plain onSubmit={() => {}} draftUser={null} frame={frame} />);
    expect(screen.queryByText('Message us on WhatsApp')).toBeNull();
    expect(screen.getByTestId('onboarding-continue').textContent).toBe('Continue');
  });
  it('a bio validation error (too long / has a link) stays plain', () => {
    render(<PosterBio bio="x" link="" onBio={() => {}} onLink={() => {}} badLink={false} plain error="Your bio can be up to 1200 characters." onSkip={() => {}} onContinue={() => {}} />);
    expect(screen.queryByText('Message us on WhatsApp')).toBeNull();
    expect(screen.getByTestId('onboarding-finish').textContent).toBe('Finish');
  });
  it('the photo step offline: the uploader\'s own line, once, and a saved photo still continues', () => {
    const set = (v: boolean) => Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true });
    set(false);
    try {
      render(<PosterPhoto photoUrl="https://x/y.jpg" send={async () => {}} onSignIn={() => {}} onStage={() => {}} onContinue={() => {}} />);
      expect(screen.getAllByText(/You are offline/)).toHaveLength(1);
      expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(false);
    } finally {
      set(true);
    }
  });
  it('RolesCardV3: a save error shows WhatsApp and Try again; the plain branch does not', () => {
    const props = { picked: ['dancer'] as never, onToggle: () => {}, busy: false, onContinue: () => {} };
    const { unmount } = render(<RolesCardV3 {...props} error="Could not save." />);
    expect(screen.getByText('Message us on WhatsApp')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    unmount();
    render(<RolesCardV3 {...props} error="Pick a role." plain />);
    expect(screen.queryByText('Message us on WhatsApp')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
  });
});
