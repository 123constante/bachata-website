// @vitest-environment jsdom
/**
 * homeOneRow: ONE filter row on home -- All, Pick date, Near me, Festivals (a link) -- and no folder tabs.
 * The old words (Today, Weekend, Party, Class) went with the home-row-draw brief (owner 2026-12-28).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PosterRow, type PosterSel } from '../PosterRow';
import { menuRows } from '../menuModel';

afterEach(cleanup);
const geo = { status: 'idle' as const, request: () => {}, clear: () => {} };
const row = (sel: PosterSel, onSelect = vi.fn(), over: object = {}, dayLabel: string | null = null) => {
  render(<MemoryRouter><PosterRow geo={{ ...geo, ...over }} sel={sel} onSelect={onSelect} dayLabel={dayLabel} /></MemoryRouter>);
  return onSelect;
};
const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);

describe('the one row', () => {
  it('is All, Pick date, Near me and a real link to /festivals', () => {
    row('all');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['All', 'Pick date', 'Near me']);
    expect(screen.getByRole('link', { name: 'Festivals' }).getAttribute('href')).toBe('/festivals');
    expect(pressed()).toEqual(['All']);
    expect(screen.queryByText(/^(Today|Weekend|Party|Class|Festival)$/)).toBeNull();
  });
  it('shows the picked day as the word, and tapping it asks for the sheet again', () => {
    const onSelect = row('date', vi.fn(), {}, 'Sat 2 Jan');
    expect(pressed()).toEqual(['Sat 2 Jan']);
    fireEvent.click(screen.getByText('Sat 2 Jan'));
    expect(onSelect).toHaveBeenLastCalledWith('date');
  });
  it('Near me: the cancel hint shows at once, and a second tap cancels', () => {
    const onSelect = row('near', vi.fn(), { status: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Tap Near me again to cancel');
    fireEvent.click(screen.getByText(/^Finding/));
    expect(onSelect).toHaveBeenLastCalledWith('all');
  });
  it('the words carry their tap-counter kinds; Near me is counted by the list', () => {
    row('all');
    const kind = (t: string) => screen.getByText(t).getAttribute('data-home-tap');
    expect(['All', 'Pick date', 'Near me', 'Festivals'].map(kind)).toEqual(['word_all', 'word_date', null, 'word_festivals']);
  });
});

describe('the menu', () => {
  it('links London parties and London classes', () => {
    const { browse } = menuRows({ role: 'signedOut', signInHref: '', venuesHref: '', communityHref: '', accountHref: '', organiserHomeHref: '', sellTicketsHref: '' });
    expect(browse.filter((r) => /^London /.test(r.label)).map((r) => [r.label, r.href])).toEqual([['London parties', '/parties'], ['London classes', '/classes']]);
  });
});

describe('home shell source (flag wiring)', () => {
  const shell = readFileSync(resolve(__dirname, '../../home-map/HomeMapShell.tsx'), 'utf8');
  it('hides the folder tabs and pins the list under homeOneRow', () => {
    expect(shell).toMatch(/flags\.homeFeedLook && !oneRow &&/);
    expect(shell).toMatch(/const tab = oneRow \? 'all' : state\.tab;/);
  });
});
