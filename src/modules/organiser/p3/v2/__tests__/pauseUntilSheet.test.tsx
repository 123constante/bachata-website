// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PauseSheet, PauseUntilSheet } from '../EventStatusSheets';
import { pauseFailure, pausePicks } from '../eventStatusModel';

afterEach(cleanup);
const TODAY = '2026-12-15'; // a Tuesday
const NIGHTS = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27'];
const BLOCK = 'pause_blocked_by_bookings [{"date":"2026-12-16","occurrence_id":"a"},{"date":"2026-12-23","occurrence_id":"b"}]';
type P = React.ComponentProps<typeof PauseUntilSheet>;
const mount = (o: Partial<P> = {}) => {
  const onConfirm = vi.fn();
  const onClearFailure = vi.fn();
  const utils = render(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={null} onClose={vi.fn()} onConfirm={onConfirm} onClearFailure={onClearFailure} {...o} />);
  return { onConfirm, onClearFailure, ...utils };
};
const btn = (t: RegExp | string) => screen.getByRole('button', { name: t }) as HTMLButtonElement;
const html = () => document.body.textContent ?? '';

describe('pausePicks', () => {
  it('lands on the next real night on or after the count, never today', () => {
    expect(pausePicks(NIGHTS, TODAY)).toEqual([
      { label: '1 week', date: '2026-12-23' }, { label: '2 weeks', date: '2026-12-30' }, { label: '1 month', date: '2027-01-20' },
    ]);
    expect(pausePicks(['2026-12-15'], TODAY)).toEqual([]);
    expect(pausePicks([], TODAY)).toEqual([]);
  });
});

describe('PauseUntilSheet', () => {
  it('a quick pick shows the exact day and sends ONE confirm with that date', () => {
    const { onConfirm } = mount();
    expect(btn(/Pick when it is back/).disabled).toBe(true);
    fireEvent.click(btn(/1 month/));
    fireEvent.click(btn('Pause until 20 Jan'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith('2027-01-20');
  });
  it('Pick a date is a month calendar inside the picker: only the event\'s own nights, one pick, ONE confirm', () => {
    const { onConfirm } = mount();
    fireEvent.click(btn('Pick a date'));
    expect(screen.getByTestId('pu-cal-month').textContent).toBe('December 2026');
    expect((btn('Tue 15 Dec') as HTMLButtonElement).disabled).toBe(true);
    expect(btn('Wed 16 Dec').disabled).toBe(false);
    expect(btn('Thu 17 Dec').disabled).toBe(true);
    
    fireEvent.click(btn('Next month'));
    expect(screen.getByTestId('pu-cal-month').textContent).toBe('January 2027');
    expect(btn('Thu 7 Jan').disabled).toBe(true);
    expect(btn('Wed 20 Jan').disabled).toBe(false);
    fireEvent.click(btn('Wed 6 Jan'));
    expect(btn('Pick a date').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn('Pause until 6 Jan'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith('2027-01-06');
  });
  it('Not sure yet is only a choice: it shows the line, the button says Pause, and nothing saves until Pause', () => {
    const { onConfirm } = mount();
    expect(btn(/Pick when it is back/).disabled).toBe(true);
    fireEvent.click(btn('Not sure yet'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(html()).toContain('Paused with no date. We remind you after 30 days.');
    fireEvent.click(btn('Pause'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(null);
  });
  it('a pick shows the Back on box and the hidden line before saving', () => {
    mount();
    fireEvent.click(btn(/1 month/));
    expect(screen.getByTestId('evs-back-on-box').textContent).toContain('Back on Wed 20 Jan');
    expect(html()).toContain('Hidden from the calendar until then. It goes live by itself that morning.');
  });
  it('calendar limits: day before tomorrow and after today+365 are off; no month before or after the window', () => {
    mount();
    fireEvent.click(btn('Pick a date'));
    expect(btn('Previous month').disabled).toBe(true);
    for (let i = 0; i < 12; i++) fireEvent.click(btn('Next month'));
    expect(screen.getByTestId('pu-cal-month').textContent).toBe('December 2027');
    expect(btn('Wed 15 Dec').disabled).toBe(false);
    expect(btn('Wed 22 Dec').disabled).toBe(true);
    expect(btn('Next month').disabled).toBe(true);
  });
  it('busy: Loading shows, the button says Pausing and a second tap sends nothing', () => {
    const { onConfirm } = mount({ busy: true });
    expect(screen.getByTestId('evs-loading').textContent).toBe('Loading');
    expect(screen.queryByTestId('evs-skeleton')).toBeNull();
    expect(screen.getAllByTestId('evs-quick').length).toBeGreaterThan(0);
    expect(btn('Pausing\u2026').disabled).toBe(true);
    fireEvent.click(btn('Pausing\u2026'));
    expect(onConfirm).not.toHaveBeenCalled();
  });
  it('blocked: lists the nights, hides raw text, Pick another day keeps the chosen date', () => {
    const view = mount();
    fireEvent.click(btn(/1 month/));
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: BLOCK, network: false }} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(html()).toContain("Can't pause yet");
    expect(html()).toContain('2 dates before 20 Jan have people booked');
    expect(screen.getByTestId('evs-blocked-nights').textContent).toContain('Wed 16 Dec');
    expect(html()).not.toContain('pause_blocked_by_bookings');
    fireEvent.click(screen.getByTestId('evs-pick-another'));
    expect(view.onClearFailure).toHaveBeenCalled();
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={null} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(btn('Pause until 20 Jan')).toBeTruthy();
  });
  it('retry error keeps the date and Try again resends it; raw text never shows', () => {
    const view = mount();
    fireEvent.click(btn(/2 weeks/));
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: 'retryable: booking check failed XYZ', network: false }} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(html()).toContain('We could not pause it');
    expect(html()).toContain('Try again, we could not check bookings');
    expect(html()).toContain('Back on Wed 30 Dec');
    expect(html()).not.toContain('XYZ');
    fireEvent.click(btn('Try again'));
    expect(view.onConfirm).toHaveBeenCalledWith('2026-12-30');
  });
  it('no signal keeps the date and offers the Pause until button', () => {
    const view = mount();
    fireEvent.click(btn(/1 week/));
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: '', network: true }} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(html()).toContain('No signal. Your date is kept.');
    fireEvent.click(btn('Pause until 23 Dec'));
    expect(view.onConfirm).toHaveBeenCalledWith('2026-12-23');
  });
  it('too-far refusal has its own line', () => {
    const view = mount();
    fireEvent.click(btn(/1 week/));
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: 'back_on_too_far', network: false }} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(html()).toContain('Pick a day within a year');
    expect(html()).not.toContain('Pick a day after today');
  });
  it('Go to those dates calls onSeeDates', () => {
    const onSeeDates = vi.fn();
    const view = mount({ onSeeDates });
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: BLOCK, network: false }} onSeeDates={onSeeDates} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    fireEvent.click(screen.getByTestId('evs-see-dates'));
    expect(onSeeDates).toHaveBeenCalled();
  });
  it('date refusal says so with no Try again', () => {
    const view = mount();
    fireEvent.click(btn(/1 week/));
    view.rerender(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={{ text: 'back_on_not_after_today', network: false }} onClose={vi.fn()} onConfirm={view.onConfirm} onClearFailure={view.onClearFailure} />);
    expect(html()).toContain('Pick a day after today');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});

describe('pauseFailure words', () => {
  it('maps every kind and never passes raw text', () => {
    expect(pauseFailure({ text: 'version_conflict: x', network: false })).toMatchObject({ kind: 'error', retry: true });
    expect(pauseFailure({ text: 'permission_denied: nope', network: false })).toMatchObject({ line: 'You cannot change this event', retry: false });
    expect(pauseFailure({ text: 'boom secret', network: false })).toMatchObject({ kind: 'error' });
    expect(JSON.stringify(pauseFailure({ text: 'boom secret', network: false }))).not.toContain('secret');
    expect(pauseFailure(null)).toEqual({ kind: 'offline' });
  });
});

describe('flag off', () => {
  it('the old PauseSheet is untouched: one confirm, no picker', () => {
    const onConfirm = vi.fn();
    render(<PauseSheet name="Coco Loco" onClose={vi.fn()} onConfirm={onConfirm} />);
    expect(screen.queryByText('When is it back?')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
