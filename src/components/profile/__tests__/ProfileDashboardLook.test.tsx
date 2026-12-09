// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ComponentType } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const { navigate, mockFlags } = vi.hoisted(() => ({ navigate: vi.fn(), mockFlags: { dashboardLookTeacherDj: false } }));

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/lib/featureFlags', () => ({ flags: mockFlags }));

import { TeacherDashboard } from '../TeacherDashboard';
import { DJDashboard } from '../DJDashboard';
import { buildCityPath } from '@/lib/cityPath';

const classesPath = buildCityPath('london', 'classes');
const partiesPath = buildCityPath('london', 'parties');

beforeEach(() => navigate.mockClear());
afterEach(() => cleanup());

describe('flag off: old dashboards untouched', () => {
  it.each([
    ['teacher', TeacherDashboard, 'Classes: 0'],
    ['dj', DJDashboard, 'Upcoming gigs: 0'],
  ])('%s keeps tabs', (_n, C, zero) => {
    mockFlags.dashboardLookTeacherDj = false;
    render(<C />);
    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText(zero)).toBeTruthy();
  });
});

type Link = [label: string, to: string];
const cases: [string, ComponentType, string, string, Link[]][] = [
  ['teacher', TeacherDashboard, 'Your classes', 'Add Class', [
    ['Manage Classes', classesPath], ['Manage Calendar', classesPath], ['Update Availability', classesPath],
    ['Update Profile', '/profile'], ['Add FAQ', '/profile'],
  ]],
  ['dj', DJDashboard, 'Your gigs', 'Add Gig', [
    ['Manage Events', partiesPath], ['Manage Mixes', '/djs'], ['Update Visibility', '/djs'],
    ['Update Profile', '/profile'], ['Add FAQ', '/profile'],
  ]],
];

describe.each(cases)('flag on: %s', (_n, C, title, primary, links) => {
  beforeEach(() => { mockFlags.dashboardLookTeacherDj = true; });

  it('has no tabs and no fake zeros', () => {
    const { container } = render(<C />);
    expect(screen.queryByText('Overview')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(container.textContent).not.toMatch(/: 0/);
    expect(screen.getByRole('heading', { name: title })).toBeTruthy();
  });

  it('has exactly one primary button going to /create-event', () => {
    render(<C />);
    const btns = screen.getAllByRole('button');
    expect(btns).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: primary }));
    expect(navigate).toHaveBeenCalledWith('/create-event');
  });

  it.each(links)('link %s -> %s', (label, to) => {
    render(<C />);
    const matches = screen.getAllByText(label);
    expect(matches).toHaveLength(1);
    fireEvent.click(matches[0]);
    expect(navigate).toHaveBeenCalledWith(to);
  });
});
