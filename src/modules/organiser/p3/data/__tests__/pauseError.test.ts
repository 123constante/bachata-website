import { describe, expect, it } from 'vitest';
import { mapPauseError } from '../pauseError';

describe('mapPauseError', () => {
  it('retryable -> retry', () => {
    expect(mapPauseError('retryable: booking_check_failed boom')).toEqual({ kind: 'retry' });
  });
  it('blocked carries the nights', () => {
    const raw = 'invalid_transition: pause_blocked_by_bookings [{"date":"2027-02-05","occurrence_id":"o1"},{"date":"2027-02-12","occurrence_id":"o2"}]';
    expect(mapPauseError(raw)).toEqual({
      kind: 'blocked',
      nights: [{ date: '2027-02-05', occurrenceId: 'o1' }, { date: '2027-02-12', occurrenceId: 'o2' }],
    });
  });
  it('malformed or odd blocked JSON -> other, no raw text', () => {
    for (const raw of ['invalid_transition: pause_blocked_by_bookings [{oops', 'pause_blocked_by_bookings', 'pause_blocked_by_bookings [{"date":1}]', 'pause_blocked_by_bookings {"a":1}']) {
      expect(mapPauseError(raw)).toEqual({ kind: 'other' });
    }
  });
  it('back_on refusals -> date', () => {
    expect(mapPauseError('invalid_payload: back_on_not_after_today').kind).toBe('date');
    expect(mapPauseError('invalid_payload: back_on_too_far: at most 365 days out').kind).toBe('date');
  });
  it('series_not_paused -> notPaused', () => {
    expect(mapPauseError('invalid_transition: series_not_paused').kind).toBe('notPaused');
  });
  it('anything else, and non-strings -> other', () => {
    expect(mapPauseError('permission denied for table x')).toEqual({ kind: 'other' });
    expect(mapPauseError(undefined as unknown as string)).toEqual({ kind: 'other' });
  });
});
