// @vitest-environment jsdom
// P491 W5a: the invite's no_profile screen is the setup card; the return path is the invite URL itself.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NoProfileScreen } from '../JoinScreens';

describe('invite no_profile screen', () => {
  it('shows the card, returns to the invite, and has a way out', () => {
    render(<MemoryRouter initialEntries={['/invite/tok123']}><NoProfileScreen /></MemoryRouter>);
    expect(screen.getByTestId('invite-stamp').textContent).toBe('Team invite');
    expect(screen.getByRole('heading').textContent).toBe('You\u2019re nearly on the team');
    expect(screen.getByTestId('setup-prompt-card').textContent).toContain('One step left');
    expect(screen.getByTestId('setup-prompt-card').textContent).toContain('Set up your profile, then join');
    expect(screen.getByTestId('setup-prompt-go').getAttribute('href')).toBe(`/finish-profile?returnTo=${encodeURIComponent('/invite/tok123')}`);
    const home = screen.getByTestId('invite-home');
    expect(home.textContent).toBe('Back to the calendar');
    expect(home.getAttribute('href')).toBe('/');
  });
});
