// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PosterBackAgain, PosterDone, PosterPhoto, PosterRoles } from '../PosterSteps';

afterEach(cleanup);

describe('poster screens added for the screen-check cases', () => {
  it('Back-again names the question the person was on and carries on', () => {
    const onGo = vi.fn();
    render(<PosterBackAgain n={4} onGo={onGo} />);
    expect(screen.getByText('Your answers are saved. You were on question 4 of 9.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Carry on where I was' }));
    expect(onGo).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['London', 'Welcome to the London bachata scene.'],
    [null, 'Welcome to the bachata scene.'],
  ])('Done with city %s', (city, line) => {
    render(<PosterDone end="/app" city={city} onDone={() => undefined} />);
    expect(screen.getByText(line)).toBeTruthy();
  });

  it('Roles: one row per role with its line, Continue off with a reason when none is picked', () => {
    render(<PosterRoles picked={[]} onToggle={() => undefined} onContinue={() => undefined} />);
    expect(screen.getByTestId('onboarding-role-dj').textContent).toBe('DJPlay at nights');
    expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Pick at least one to continue.')).toBeTruthy();
  });

  it('Photo step without a photo: the circle words are its own text (no wrapper span)', () => {
    render(<PosterPhoto photoUrl={null} onPickPhoto={() => undefined} onContinue={() => undefined} />);
    const face = screen.getByTestId('poster-photo-face');
    expect(face.querySelector('span')).toBeNull();
    expect(face.textContent).toBe('Your face,looking at the camera');
  });
});
