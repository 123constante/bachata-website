// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { PosterBio, PosterName, PosterPhoto } from '../PosterSteps';

const profile = { first_name: 'Amara' } as never;
const name = (error: string | null) => render(<PosterName profile={profile} busy={false} error={error} onSubmit={() => {}} draftUser={null} />);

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
  it('offline on the photo step: the spec line, button disabled; online restores', () => {
    const set = (v: boolean) => Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true });
    set(false);
    const { unmount } = render(<PosterPhoto photoUrl="https://x/y.jpg" onPickPhoto={() => {}} onContinue={() => {}} />);
    expect(screen.getByText(/You are offline\. You can still pick and crop/)).toBeTruthy();
    expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(true);
    unmount();
    set(true);
    render(<PosterPhoto photoUrl="https://x/y.jpg" onPickPhoto={() => {}} onContinue={() => {}} />);
    expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(false);
  });
});
