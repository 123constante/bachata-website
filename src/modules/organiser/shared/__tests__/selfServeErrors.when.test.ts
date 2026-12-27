import { describe, expect, it } from 'vitest';
import { commandErrorMessage } from '../selfServeErrors';
import { scheduleView } from '../../events/schedule';

describe('"When is it?" words', () => {
  it('a skipped night with raffle entries has plain words', () => {
    expect(commandErrorMessage({ message: 'has_raffle_entries: occurrence 1 on 2027-01-02 has raffle entries and cannot be made a break (cancel it instead)' }))
      .toBe('People have entered the raffle for this date, so it cannot be skipped. Cancel it instead, so they see why.');
  });
  it('picked dates no longer send the organiser to the team', () => {
    const dates = [{ occurrence_date: '2027-01-02' }, { occurrence_date: '2027-01-13' }] as never;
    expect(scheduleView({ format: 'recurring', lifecycle_status: 'live', recurrence_rule: null }, dates).reason).toBe("This event's dates are listed one by one. Open a date below to change it.");
  });
});
