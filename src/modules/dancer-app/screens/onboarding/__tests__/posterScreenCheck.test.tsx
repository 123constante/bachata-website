// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PosterBackAgain, PosterPhoto } from '../PosterSteps';

afterEach(cleanup);

describe('poster screens added for the screen-check cases', () => {
  it('Back-again names the question the person was on and carries on', () => {
    const onGo = vi.fn();
    const onNotNow = vi.fn();
    render(<PosterBackAgain card={{ name: 'Ana', line: 'Follower' }} n={4} total={7} onGo={onGo} onNotNow={onNotNow} />);
    expect(screen.getByText('Your answers are saved. You were on question 4 of 7.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Carry on where I was' }));
    expect(onGo).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(onNotNow).toHaveBeenCalledTimes(1);
  });

  it('Photo step without a photo: the shared uploader, its one button pinned with the reason under it', () => {
    render(<PosterPhoto photoUrl={null} send={async () => undefined} onSignIn={() => undefined} onStage={() => undefined} onContinue={() => undefined} />);
    expect(screen.getByTestId('face-uploader').getAttribute('data-stage')).toBe('idle');
    const pin = screen.getByTestId('face-pick').closest('.poster-signup-pin');
    expect(pin?.querySelectorAll('button')).toHaveLength(1);
    expect(pin?.textContent).toBe('Upload photoAdd a photo to continue.');
  });
});
