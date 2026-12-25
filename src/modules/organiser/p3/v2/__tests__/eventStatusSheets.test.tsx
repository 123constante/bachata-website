// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
const preview = vi.hoisted(() => vi.fn());
vi.mock('../../data/repeat', () => ({ previewRepeat: preview }));
import { V2Sheet } from '../V2Sheet';
import { CancelAllSheet, EndSheet, PauseSheet, RemoveBlockedSheet, RemoveSheet } from '../EventStatusSheets';
import { comingTwoDates, seriesRuleDay, refusalKind, shortDay, weekdayName, type SoldState } from '../eventStatusModel';

afterEach(cleanup);
const TODAY = '2026-12-09'; // a Wednesday
const dates = [
  { date: '2026-12-09', cancelled: false },
  { date: '2026-12-11', cancelled: false },
  { date: '2026-12-18', cancelled: true },
  { date: '2026-12-25', cancelled: false },
  { date: '2027-01-01', cancelled: false },
];
const base = { name: 'Ritmo', onClose: vi.fn() };
const end = (o: Partial<React.ComponentProps<typeof EndSheet>> = {}) => render(
  <EndSheet {...base} weekly tonight={false} paused={false} dates={dates} today={TODAY} weekday="Friday" ruleDay={5}
    onConfirm={vi.fn()} onPause={vi.fn()} onCancelAll={vi.fn()} onRemove={vi.fn()} {...o} />,
  { wrapper: ({ children }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider> },
);
const confirm = () => screen.getByTestId('evs-confirm') as HTMLButtonElement;

describe('model', () => {
  it('coming two dates skip cancelled, include today, soonest first', () => {
    expect(comingTwoDates(dates, TODAY).map((d) => d.label)).toEqual(['Wed 9 Dec', 'Fri 11 Dec']);
    expect(comingTwoDates(dates, '2026-12-11').map((d) => d.label)).toEqual(['Fri 11 Dec', 'Fri 25 Dec']);
    expect(comingTwoDates(dates.slice(0, 2), '2026-12-11')).toHaveLength(1);
    expect(comingTwoDates([], TODAY)).toEqual([]);
  });
  it('rule weekday filter never offers a non-rule date', () => {
    expect(comingTwoDates(dates, TODAY, 5).map((d) => d.label)).toEqual(['Fri 11 Dec', 'Fri 25 Dec']);
    expect(comingTwoDates([{ date: '2026-12-12', cancelled: false }], TODAY, 5)).toEqual([]);
  });
  it('one rule weekday: the rule wins over the shown day, one fallback when there is no rule', () => {
    const rule = { format: 'recurring', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } } };
    expect(seriesRuleDay(rule, 'Saturday')).toBe(5);
    expect(seriesRuleDay({ format: 'one_off', recurrence_rule: null }, 'Saturday')).toBe(6);
    expect(seriesRuleDay({ format: 'one_off', recurrence_rule: null }, '')).toBe(0);
  });
  it('words', () => {
    expect(shortDay('2026-12-11')).toBe('Fri 11 Dec');
    expect(weekdayName('2026-12-11')).toBe('Friday');
    expect(refusalKind('series_has_sales tickets 2026-12-11').kind).toBe('tickets');
    expect(refusalKind('series_has_sales raffle 2026-12-11').kind).toBe('other');
    expect(refusalKind(null).kind).toBe('other');
  });
});

describe('EndSheet dry run', () => {
  const ws = {
    series: { id: 's1', version: 3, format: 'recurring', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } } },
    organiserIds: [], endedOn: null, dates: dates.map((d) => ({ occurrence_date: d.date })),
  } as unknown as EventWorkspace;
  it('a picked last night is checked before it can be confirmed; No more is not', async () => {
    preview.mockReset().mockResolvedValue({ will_remove: ['a', 'b'] });
    const onConfirm = vi.fn();
    end({ ws, onConfirm });
    expect(screen.queryByTestId('dry-run')).toBeNull();
    expect(confirm().disabled).toBe(false);
    fireEvent.click(screen.getByText('Fri 25 Dec'));
    expect(confirm().disabled).toBe(true);
    await waitFor(() => expect(confirm().disabled).toBe(false));
    expect(screen.getByTestId('dry-line-removed').textContent).toBe('This removes 2 dates already on the calendar.');
    expect(preview.mock.calls[0][2].payload).toMatchObject({ weekdays: [5], end: { kind: 'until_date', date: '2026-12-25' }, dry_run: true });
    fireEvent.click(confirm());
    expect(onConfirm).toHaveBeenCalledWith({ last: '2026-12-25', answer: null });
    fireEvent.click(screen.getByText('No more'));
    expect(screen.queryByTestId('dry-run')).toBeNull();
  });
  it('a failed check keeps it off and the pick stays; a one-off is never checked', async () => {
    preview.mockReset().mockRejectedValue(new Error('Failed to fetch'));
    end({ ws });
    fireEvent.click(screen.getByText('Fri 25 Dec'));
    await waitFor(() => expect(screen.getByTestId('dry-error')).toBeTruthy());
    expect(confirm().disabled).toBe(true);
    expect(screen.getByText('Fri 25 Dec').getAttribute('aria-pressed')).toBe('true');
    cleanup();
    end({ ws, weekly: false });
    expect(screen.queryByTestId('dry-run')).toBeNull();
  });
});

describe('EndSheet', () => {
  it.each([
    ['weekly', true, 'End Ritmo?'],
    ['one-off', false, 'Pause or end Ritmo?'],
  ])('%s title and parts', (_n, weekly, title) => {
    end({ weekly });
    expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
    expect(screen.getByText('Dancers will see it as finished.')).toBeTruthy();
    expect(!!screen.queryByTestId('evs-last')).toBe(weekly);
    expect(!!screen.queryByText('Cancel every coming Friday instead')).toBe(weekly);
    expect(screen.getByText('Added by mistake? Remove it')).toBeTruthy();
    expect(screen.queryByTestId('v2-sheet')?.querySelector('.ev2-sheet-grab')).toBeNull();
    expect(screen.getByText('Close')).toBeTruthy();
  });
  it('labels on a rule day that is today (Fri 11 Dec, Fri 25 Dec)', () => {
    end({ today: '2026-12-11' });
    const labels = Array.from(screen.getByTestId('evs-last').querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(['No more', 'Fri 11 Dec', 'Fri 25 Dec']);
  });
  it('labels when today is not a rule day, and an added non-rule date is never offered', () => {
    end({ dates: [...dates, { date: '2026-12-12', cancelled: false }] });
    const labels = Array.from(screen.getByTestId('evs-last').querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(['No more', 'Fri 11 Dec', 'Fri 25 Dec']);
    expect(screen.queryByText('Sat 12 Dec')).toBeNull();
    expect(screen.queryByText('Wed 9 Dec')).toBeNull();
  });
  it('weekly offers No more (pressed) and two dates', () => {
    end();
    const row = screen.getByTestId('evs-last');
    expect(row.querySelectorAll('button')).toHaveLength(3);
    expect(screen.getByText('No more').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByText('Fri 11 Dec'));
    expect(screen.getByText('Fri 11 Dec').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('No more').getAttribute('aria-pressed')).toBe('false');
  });
  it('paused hides the pause link', () => {
    end({ paused: true });
    expect(screen.queryByText('Only a break? Pause it')).toBeNull();
  });
  it('tonight on: confirm waits for the answer; picking a later last night drops the question', () => {
    const onConfirm = vi.fn();
    end({ tonight: true, onConfirm });
    expect(screen.getByText('Did tonight happen?')).toBeTruthy();
    expect(confirm().disabled).toBe(true);
    expect(confirm().style.marginTop).toBe('14px');
    fireEvent.click(screen.getByText('Fri 11 Dec'));
    expect(screen.queryByText('Did tonight happen?')).toBeNull();
    expect(confirm().disabled).toBe(false);
    expect(confirm().style.marginTop).toBe('0px');
    fireEvent.click(screen.getByText('No more'));
    expect(confirm().disabled).toBe(true);
    fireEvent.click(screen.getByText('Yes, it ran'));
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    expect(onConfirm).toHaveBeenCalledWith({ last: null, answer: 'ran' });
  });
  it('tonight off: no question and confirm works; busy disables; error shows and keeps picks', () => {
    const onConfirm = vi.fn();
    const { rerender } = end({ onConfirm });
    expect(screen.queryByText('Did tonight happen?')).toBeNull();
    fireEvent.click(screen.getByText('Fri 11 Dec'));
    rerender(<EndSheet {...base} weekly tonight={false} paused={false} dates={dates} today={TODAY} weekday="Friday" ruleDay={5} error="Nope" busy
      onConfirm={onConfirm} onPause={vi.fn()} onCancelAll={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toBe('Nope');
    expect(confirm().disabled).toBe(true);
    expect(screen.getByText('Fri 11 Dec').getAttribute('aria-pressed')).toBe('true');
  });
  it('the end sheet offers tonight as a last night (frame ev-end-tonight: Fri 11 Dec, Fri 18 Dec on Fri 11 Dec)', () => {
    const fri = ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25'].map((date) => ({ date, cancelled: false }));
    end({ dates: fri, today: '2026-12-11', tonight: true });
    const choices = Array.from(document.querySelectorAll('[data-testid="evs-last"] button')).map((b) => b.textContent);
    expect(choices).toEqual(['No more', 'Fri 11 Dec', 'Fri 18 Dec']);
  });
  it('links call back', () => {
    const f = { onPause: vi.fn(), onCancelAll: vi.fn(), onRemove: vi.fn() };
    end(f);
    fireEvent.click(screen.getByText('Only a break? Pause it'));
    fireEvent.click(screen.getByText('Cancel every coming Friday instead'));
    fireEvent.click(screen.getByText('Added by mistake? Remove it'));
    expect(f.onPause).toHaveBeenCalled(); expect(f.onCancelAll).toHaveBeenCalled(); expect(f.onRemove).toHaveBeenCalled();
  });
});

describe('PauseSheet', () => {
  it('words and buttons', () => {
    const onClose = vi.fn(); const onConfirm = vi.fn();
    render(<PauseSheet name="Ritmo" onClose={onClose} onConfirm={onConfirm} />);
    expect(screen.getByRole('dialog', { name: 'Pause Ritmo?' })).toBeTruthy();
    expect(screen.getByText(/Tickets already sold are not refunded/)).toBeTruthy();
    fireEvent.click(screen.getByText('Pause it')); expect(onConfirm).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Keep it on')); expect(onClose).toHaveBeenCalled();
  });
});

describe('CancelAllSheet', () => {
  const sheet = (sold: SoldState, extra: Partial<React.ComponentProps<typeof CancelAllSheet>> = {}) => render(
    <CancelAllSheet {...base} weekday="Friday" sold={sold} onRetrySold={vi.fn()} onSeeBuyers={vi.fn()} onConfirm={vi.fn()} {...extra} />,
  );
  it.each([
    [{ kind: 'known', count: 0 }, null, false],
    [{ kind: 'known', count: 1 }, '1 ticket sold.', false],
    [{ kind: 'known', count: 12 }, '12 tickets sold.', false],
    [{ kind: 'loading' }, null, true],
    [{ kind: 'failed' }, null, true],
  ] as Array<[SoldState, string | null, boolean]>)('sold %j', (sold, line, disabled) => {
    sheet(sold);
    expect(screen.getByRole('dialog', { name: 'Cancel every coming Friday?' })).toBeTruthy();
    if (line) expect(screen.getByText(line)).toBeTruthy();
    expect(!!screen.queryByText('See buyers')).toBe(!!line);
    expect(confirm().disabled).toBe(disabled);
    expect(!!screen.queryByText('Try again')).toBe(sold.kind === 'failed');
  });
  it('retry and busy', () => {
    const onRetrySold = vi.fn();
    sheet({ kind: 'failed' }, { onRetrySold });
    fireEvent.click(screen.getByText('Try again')); expect(onRetrySold).toHaveBeenCalled();
  });
  it('busy disables a known count', () => {
    sheet({ kind: 'known', count: 0 }, { busy: true });
    expect(confirm().disabled).toBe(true);
  });
});

describe('RemoveSheet', () => {
  it.each([
    [false, false, 'It leaves your events and the calendar. Only the Bachata Calendar team can bring it back.'],
    [true, false, 'It moves to Finished in your events. No new dates show in the calendar.'],
  ])('stays=%s', (stays, tonight, line) => {
    render(<RemoveSheet {...base} stays={stays} tonight={tonight} onConfirm={vi.fn()} />);
    expect(screen.getByText(line)).toBeTruthy();
    expect(confirm().disabled).toBe(false);
  });
  it('tonight: disabled until answered, then sends the answer', () => {
    const onConfirm = vi.fn();
    render(<RemoveSheet {...base} stays={false} tonight onConfirm={onConfirm} />);
    expect(confirm().disabled).toBe(true);
    fireEvent.click(screen.getByText('No'));
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    expect(onConfirm).toHaveBeenCalledWith('not_running');
  });
});

describe('RemoveBlockedSheet', () => {
  const blocked = (message: string, extra: Partial<React.ComponentProps<typeof RemoveBlockedSheet>> = {}) => render(
    <RemoveBlockedSheet {...base} message={message} today={TODAY} onSeeBuyers={vi.fn()} {...extra} />,
  );
  it.each([
    [12, false, '12 tickets sold, so it cannot be removed.', 'Refund the buyers first.'],
    [1, false, '1 ticket sold, so it cannot be removed.', 'Refund the buyers first.'],
    [0, false, 'Tickets are sold, so it cannot be removed.', 'Refund the buyers first.'],
    [null, true, 'Tickets are sold, so it cannot be removed.', 'Cancel those dates first.'],
    [3, true, '3 tickets sold, so it cannot be removed.', 'Cancel those dates first.'],
  ])('tickets %s free=%s', (soldCount, allFree, a, b) => {
    blocked('series_has_sales tickets 2026-12-18', { soldCount, allFree });
    expect(screen.getByText(a)).toBeTruthy();
    expect(screen.getByText(b)).toBeTruthy();
    expect(screen.getByText('See buyers')).toBeTruthy();
    expect(screen.getByText('Keep it')).toBeTruthy();
  });
  it.each([
    ['series_has_sales guest_list 2026-12-18', /guest list/],
    ['series_has_sales raffle 2026-12-18', /There is a raffle on/],
    ['permission_denied: ending it needs an admin', /only the Bachata Calendar team/],
  ])('other refusal %s has no See buyers', (message, re) => {
    blocked(message);
    expect(screen.getByTestId('evs-blocked-other').textContent).toMatch(re);
    expect(screen.queryByText('See buyers')).toBeNull();
    expect(screen.getByText('Keep it')).toBeTruthy();
  });
  it('passes refusal: team-only words, no date, no cancel or refund step', () => {
    expect(refusalKind('invalid_transition: series_has_sales passes 2026-12-18').kind).toBe('other');
    blocked('invalid_transition: series_has_sales passes 2026-12-18', { soldCount: 4, allFree: false });
    const t = screen.getByTestId('evs-blocked-other').textContent;
    expect(t).toBe('People hold passes for this event, so it cannot be removed here. Ask the Bachata Calendar team to remove it.');
    expect(t).not.toMatch(/cancel|refund|December|18/i);
    expect(screen.queryByText('See buyers')).toBeNull();
    expect(screen.queryByText(/Cancel those dates|Refund the buyers/)).toBeNull();
  });
  it('shows a plain sentence, never raw server text', () => {
    blocked('boom: internal server detail');
    const t = screen.getByTestId('evs-blocked-other').textContent;
    expect(t).toBe('That did not work. Nothing has changed.');
    expect(t).not.toMatch(/boom/);
  });
});

describe('V2Sheet without the new props', () => {
  it('keeps the grab handle and the round x', () => {
    render(<V2Sheet open title="T" onClose={vi.fn()}>x</V2Sheet>);
    const root = screen.getByTestId('v2-sheet');
    expect(root.querySelector('.ev2-sheet-grab')).not.toBeNull();
    expect(screen.getByLabelText('Close').textContent).toBe('×');
    expect(root.className).toBe('ev2-sheet');
  });
});
