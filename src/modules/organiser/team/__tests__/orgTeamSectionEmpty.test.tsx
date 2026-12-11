// @vitest-environment jsdom
/** Public Team section when empty: a visitor sees nothing, the organiser sees one line linking to Team. */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { teamFromPublicRows } from '@/modules/profile/organiserTeam';
import { OrganiserTeamSection } from '@/modules/profile/OrganiserTeamSection';

describe('public Team section when empty', () => {
  const props = { team: teamFromPublicRows([]), failed: false, onRetry: () => {}, nationality: new Map(), badges: new Map(), badgesState: 'ready' as never };
  const view = (href: string | null) => render(<MemoryRouter><OrganiserTeamSection {...props} ownEmptyHref={href} /></MemoryRouter>);
  afterEach(() => cleanup());
  it('visitor sees nothing (no dead heading)', () => { const { container } = view(null); expect(container.innerHTML).toBe(''); });
  it('organiser sees one line linking to Team', () => {
    view('/account/o/team');
    expect(screen.getByTestId('org-team-own-empty').textContent).toBe('Your Team is empty. Add people in Team.');
    expect(screen.getByRole('link').getAttribute('href')).toBe('/account/o/team');
  });
});
