// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../dashBFlag', () => ({ DANCER_DASH_B_ENABLED: true }));
vi.mock('../../../api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ isLoading: true }) }));

import HomeScreen from '../HomeScreen';

afterEach(cleanup);

describe('Home while the profile is loading', () => {
  it('draws the same grey shapes as the Profile tap, never a second loading card', () => {
    render(<MemoryRouter><HomeScreen /></MemoryRouter>);
    expect(document.querySelector('.pl-dancer[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByTestId('home-b-loading')).toBeNull();
    expect(screen.queryByText(/Loading your home/)).toBeNull();
  });
});
