// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { YearsLadder } from '@/components/years/YearsLadder';

afterEach(cleanup);
const NOW = new Date().getFullYear();
const rows = () => screen.getAllByRole('radio');
const checked = () => rows().filter((r) => r.getAttribute('aria-checked') === 'true');
const shows = () => screen.getByTestId('years-ladder-shows').textContent;

describe('YearsLadder states', () => {
  it.each([
    ['null', null, null, 'Your profile shows: nothing yet'],
    ['0', NOW, 0, 'Your profile shows: Under 1 year'],
    ['1', NOW - 1, 1, 'Your profile shows: 1 year'],
    ['12', NOW - 12, 12, 'Your profile shows: 12 years'],
    ['76', NOW - 76, 76, 'Your profile shows: 76 years'],
    ['old 4', NOW - 4, 4, 'Your profile shows: 4 years'],
    ['old 8', NOW - 8, 8, 'Your profile shows: 8 years'],
    ['junk 1949', 1949, null, 'Your profile shows: nothing yet'],
    ['junk future', NOW + 1, null, 'Your profile shows: nothing yet'],
  ])('%s', (_n, value, row, text) => {
    render(<YearsLadder value={value} onChange={() => {}} />);
    expect(rows()).toHaveLength(NOW - 1950 + 1);
    expect(checked().map((r) => r.getAttribute('data-n'))).toEqual(row === null ? [] : [String(row)]);
    expect(shows()).toBe(text);
    expect(rows().filter((r) => r.tabIndex === 0)).toHaveLength(1);
  });

  it('labels, year column and radiogroup', () => {
    render(<YearsLadder value={NOW - 5} onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'How long have you been dancing?' })).toBeTruthy();
    expect(screen.getByText('Right side is the year you started.')).toBeTruthy();
    expect(rows()[0].textContent).toBe(`Less than a year${NOW}`);
    expect(checked()[0].textContent).toBe(`5 years ago${NOW - 5}`);
  });

  it('shows the error and keeps the pick', () => {
    render(<YearsLadder value={NOW - 3} onChange={() => {}} error="That year is not allowed." />);
    expect(screen.getByRole('alert').textContent).toBe('That year is not allowed.');
    expect(checked()).toHaveLength(1);
  });

  it('pick fires once per distinct pick; re-tap does not clear', () => {
    const onChange = vi.fn();
    const { rerender } = render(<YearsLadder value={null} onChange={onChange} />);
    fireEvent.click(rows()[5]);
    expect(onChange).toHaveBeenCalledWith(NOW - 5);
    rerender(<YearsLadder value={NOW - 5} onChange={onChange} />);
    fireEvent.click(rows()[5]);
    fireEvent.click(rows()[5]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(checked()).toHaveLength(1);
  });

  it('arrow keys move and select', () => {
    const onChange = vi.fn();
    render(<YearsLadder value={NOW - 5} onChange={onChange} />);
    fireEvent.keyDown(checked()[0], { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(NOW - 6);
    fireEvent.keyDown(checked()[0], { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(NOW - 4);
    fireEvent.keyDown(checked()[0], { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(1950);
    fireEvent.keyDown(checked()[0], { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(NOW);
  });

  it('does not scroll on open by default', () => {
    const spy = vi.fn();
    HTMLElement.prototype.scrollIntoView = spy;
    render(<YearsLadder value={NOW - 5} onChange={() => {}} />);
    expect(spy).not.toHaveBeenCalled();
  });

  it('scrolls the selected row to centre when scrollToSelected', () => {
    const spy = vi.fn();
    HTMLElement.prototype.scrollIntoView = spy;
    render(<YearsLadder value={NOW - 5} onChange={() => {}} scrollToSelected />);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ block: 'center' });
  });

  it('January rollover: stored year Y with now=Y+1 selects "1 year ago"', () => {
    // `now` is clamped to the browser year, so move the browser clock across New Year.
    const Y = 2026;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(Y, 11, 31, 12));
      const { rerender } = render(<YearsLadder value={Y} now={Y} onChange={() => {}} />);
      expect(checked()[0].getAttribute('data-n')).toBe('0');
      vi.setSystemTime(new Date(Y + 1, 0, 1, 12));
      rerender(<YearsLadder value={Y} now={Y + 1} onChange={() => {}} />);
      expect(checked()[0].getAttribute('data-n')).toBe('1');
      expect(checked()[0].textContent).toBe(`1 year ago${Y}`);
    } finally {
      vi.useRealTimers();
    }
  });

  it('disabled ignores taps', () => {
    const onChange = vi.fn();
    render(<YearsLadder value={null} onChange={onChange} disabled />);
    fireEvent.click(rows()[2]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
