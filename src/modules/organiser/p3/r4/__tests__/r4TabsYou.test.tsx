// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ dashboardSwitchR4: false }));
const who = vi.hoisted(() => ({ role: 'owner' }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: { role: who.role }, loading: false }) }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: unknown }) => children }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
import { R4Shell, r4TabOf } from '../R4Shell';
import { P3_PATHS, P3_BASE } from '../../shell/paths';

afterEach(() => cleanup());
const mount = (path: string) => render(<MemoryRouter initialEntries={[path]}><R4Shell /></MemoryRouter>);
const tabs = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('.r4-tab'));
const current = () => tabs().filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.dataset.tab);

// Organiser app (job A): one bar, Events / Money / More, in place of the two flagged four-tab bars.
describe('the organiser bar', () => {
  it('owner: Events, Money, More', () => {
    who.role = 'owner';
    mount(P3_PATHS.home);
    expect(tabs().map((a) => a.textContent)).toEqual(['Events', 'Money', 'More']);
    expect(tabs().map((a) => a.getAttribute('href'))).toEqual([P3_PATHS.home, P3_PATHS.money, P3_PATHS.you]);
  });
  it.each(['manager', 'contributor'])('%s: no Money tab', (role) => {
    who.role = role;
    mount(P3_PATHS.home);
    expect(tabs().map((a) => a.textContent)).toEqual(['Events', 'More']);
  });
  it.each([
    [P3_PATHS.you], [P3_PATHS.youTeam], [P3_PATHS.youTeamAdd], [P3_PATHS.youSwitch], [P3_PATHS.youAccount], [P3_PATHS.youPage],
  ])('More is current on %s', (p) => {
    who.role = 'owner';
    mount(p);
    expect(current()).toEqual(['more']);
  });
  it('Events stays current on event pages, Money on its own screens and one event\u2019s money', () => {
    who.role = 'owner';
    expect(r4TabOf(`${P3_PATHS.events}/abc`)).toBe('events');
    for (const p of [P3_PATHS.money, P3_PATHS.refunds, `${P3_BASE}/tickets`]) expect(r4TabOf(p)).toBe('money');
    expect(r4TabOf(P3_PATHS.home)).toBe('events');
    mount(`${P3_BASE}/tickets`);
    expect(current()).toEqual(['money']);
  });
});
