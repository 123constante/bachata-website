// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ organiserLookYou: false, dashboardSwitchR4: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: null, loading: false }) }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: unknown }) => children }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
import { R4Shell, r4TabOf } from '../R4Shell';
import { P3_PATHS, P3_BASE } from '../../shell/paths';

afterEach(() => cleanup());
const mount = (path: string) => render(<MemoryRouter initialEntries={[path]}><R4Shell /></MemoryRouter>);
const tabs = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('.r4-tab'));
const current = () => tabs().filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.dataset.tab);

describe('R4 tabs, flag OFF (as today)', () => {
  it('Home, Events, Tickets, Team; Team goes to the team list', () => {
    fl.organiserLookYou = false;
    mount(P3_PATHS.home);
    expect(tabs().map((a) => a.textContent)).toEqual(['Home', 'Events', 'Tickets', 'Team']);
    expect(tabs()[3].getAttribute('href')).toBe(P3_PATHS.youTeam);
    expect(document.querySelector('.r4-tabs')?.className).toBe('r4-tabs');
  });
  it('team paths light Team, the hub lights Home', () => {
    fl.organiserLookYou = false;
    expect(r4TabOf(P3_PATHS.youTeam)).toBe('team');
    expect(r4TabOf(P3_PATHS.you)).toBe('home');
    expect(r4TabOf(P3_PATHS.youAccount)).toBe('home');
  });
});

describe('R4 tabs, flag ON', () => {
  it('Home, Events, Tickets, You; You goes to the hub', () => {
    fl.organiserLookYou = true;
    mount(P3_PATHS.home);
    expect(tabs().map((a) => a.textContent)).toEqual(['Home', 'Events', 'Tickets', 'You']);
    expect(tabs()[3].getAttribute('href')).toBe(P3_PATHS.you);
    expect(tabs()[3].querySelector('svg circle')).not.toBeNull();
    expect(screen.queryByText('Team')).toBeNull();
  });
  it.each([
    [P3_PATHS.you], [P3_PATHS.youTeam], [P3_PATHS.youTeamAdd], [P3_PATHS.youSwitch], [P3_PATHS.youAccount], [P3_PATHS.youPage],
  ])('You is current on %s', (p) => {
    fl.organiserLookYou = true;
    mount(p);
    expect(current()).toEqual(['you']);
  });
  it('Events stays current on event pages, Tickets on /tickets, Home on home', () => {
    fl.organiserLookYou = true;
    expect(r4TabOf(`${P3_PATHS.events}/abc`)).toBe('events');
    expect(r4TabOf(`${P3_BASE}/tickets`)).toBe('tickets');
    expect(r4TabOf(P3_PATHS.home)).toBe('home');
    mount(`${P3_BASE}/tickets`);
    expect(current()).toEqual(['tickets']);
  });
});
