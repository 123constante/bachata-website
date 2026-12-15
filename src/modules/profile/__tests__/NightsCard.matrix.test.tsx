// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NightsCard, { type NightsCardProps } from '../NightsCard';

const base: NightsCardProps = {
  href: '/event/1', name: 'Winter Bachata Ball', posterUrl: null, weekday: 'Saturday', time: '20:00', day: '19', month: 'Dec',
  chipText: 'next week', chipSoon: false, metaLine: 'The Dance Loft', actionLabel: 'View event', initials: 'WB',
};
const wrap = (p: Partial<NightsCardProps>) => render(<MemoryRouter><NightsCard {...base} {...p} /></MemoryRouter>);
afterEach(cleanup);

describe('NightsCard ticket matrix', () => {
  it('single with time: link, weekday + time, View event, no dates pill', () => {
    wrap({});
    expect(screen.getByRole('link').getAttribute('href')).toBe('/event/1');
    expect(screen.getByTestId('nights-card-weekday').textContent).toBe('Saturday \u00b7 20:00');
    expect(screen.getByTestId('nights-card-action').textContent).toBe('View event\u203a');
    expect(screen.queryByTestId('nights-card-dates')).toBeNull();
    expect(screen.queryByTestId('nights-card-stack')).toBeNull();
  });
  it('single without time: weekday only', () => {
    wrap({ time: null });
    expect(screen.getByTestId('nights-card-weekday').textContent).toBe('Saturday');
  });
  it('series with 3 dates: button, stack, N dates pill + See dates, no time', () => {
    let clicked = 0;
    wrap({ onClick: () => { clicked++; }, dateCount: 3, actionLabel: 'See all 3 dates' });
    screen.getByRole('button').click();
    expect(clicked).toBe(1);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByTestId('nights-card-stack')).toBeTruthy();
    expect(screen.getByTestId('nights-card-dates').textContent).toBe('3 dates');
    expect(screen.getByTestId('nights-card-action').textContent).toContain('See dates');
    expect(screen.getByTestId('nights-card-weekday').textContent).toBe('Saturday');
  });
  it('series ticket button carries inline lining-nums (buttons reset font-variant-numeric)', () => {
    wrap({ onClick: () => {}, dateCount: 3, actionLabel: 'See all 3 dates' });
    expect(screen.getByRole('button').style.fontVariantNumeric).toBe('lining-nums');
  });
  it.each([[true, 'true'], [false, 'false']])('soonest=%s -> filled stub flag %s', (soonest, flag) => {
    wrap({ isSoonest: soonest });
    expect(screen.getByTestId('nights-card-stub').dataset.soonest).toBe(flag);
  });
  it('chip sits beside the weekday, never on the flyer; text passed through', () => {
    wrap({ chipText: 'Tomorrow', chipSoon: true });
    const chip = screen.getByTestId('nights-card-chip');
    expect(chip.textContent).toBe('Tomorrow');
    expect(chip.dataset.soon).toBe('true');
    expect(screen.getByTestId('nights-card-flyer').contains(chip)).toBe(false);
    expect(chip.parentElement).toBe(screen.getByTestId('nights-card-weekday').parentElement);
  });
  it('no chip when none', () => {
    wrap({ chipText: null });
    expect(screen.queryByTestId('nights-card-chip')).toBeNull();
  });
  it('no flyer: gradient + initials; with flyer: lazy img', () => {
    wrap({});
    expect(screen.getByTestId('nights-card-flyer').dataset.fallback).toBe('true');
    expect(screen.getByText('WB')).toBeTruthy();
    cleanup();
    wrap({ posterUrl: 'https://example.com/a.jpg' });
    const img = screen.getByTestId('nights-card-flyer').querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(screen.getByTestId('nights-card-flyer').dataset.fallback).toBe('false');
  });
  it('no venue: no venue line', () => {
    wrap({ metaLine: null });
    expect(screen.queryByTestId('nights-card-venue')).toBeNull();
  });
  it.each([
    ['very long name', 'Supercalifragilistic'.repeat(12)],
    ['RTL name', 'ليلة باتشاتا'],
    ['emoji name', 'Bachata 🔥💃 Night'],
  ])('%s wraps anywhere, dir=auto, never clamped', (_l, name) => {
    wrap({ name, metaLine: 'V'.repeat(80) });
    for (const id of ['nights-card-name', 'nights-card-venue']) {
      const el = screen.getByTestId(id);
      expect(el.getAttribute('dir')).toBe('auto');
      expect(el.style.overflowWrap).toBe('anywhere');
      expect(el.style.textOverflow).toBe('');
    }
    expect(screen.getByTestId('nights-card-name').textContent).toBe(name);
  });
  it('midnight-London event: stub shows the day it is given', () => {
    wrap({ day: '4', month: 'Jul', weekday: 'Saturday', time: null });
    expect(screen.getByTestId('nights-card-stub').textContent).toBe('4Jul');
  });
});
