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
  // W8b (admin M2): a date with day tickets sold and no night row comes with occurrence_id null.
  it('W8b: a null occurrence_id is parsed, not other', () => {
    const raw = 'invalid_transition: pause_blocked_by_bookings [{"date": "2027-02-05", "occurrence_id": null}]';
    expect(mapPauseError(raw)).toEqual({ kind: 'blocked', nights: [{ date: '2027-02-05', occurrenceId: null }] });
  });
  it('W8b: mixed list keeps order and ids', () => {
    const raw = 'pause_blocked_by_bookings [{"date":"2027-02-05","occurrence_id":"o1"},{"date":"2027-02-06","occurrence_id":null},{"date":"2027-02-12","occurrence_id":"o2"}]';
    expect(mapPauseError(raw).nights).toEqual([
      { date: '2027-02-05', occurrenceId: 'o1' }, { date: '2027-02-06', occurrenceId: null }, { date: '2027-02-12', occurrenceId: 'o2' },
    ]);
  });
  it('W8b: only null rows, duplicate dates and 100 rows all parse', () => {
    const only = 'pause_blocked_by_bookings [{"date":"2027-02-06","occurrence_id":null},{"date":"2027-02-07","occurrence_id":null}]';
    expect(mapPauseError(only).nights?.every((n) => n.occurrenceId === null)).toBe(true);
    const dup = 'pause_blocked_by_bookings [{"date":"2027-02-06","occurrence_id":"o1"},{"date":"2027-02-06","occurrence_id":null}]';
    expect(mapPauseError(dup).nights).toHaveLength(2);
    const rows = Array.from({ length: 100 }, (_, i) => ({ date: `2027-0${1 + (i % 9)}-${String(1 + (i % 28)).padStart(2, '0')}`, occurrence_id: i % 2 ? null : `o${i}` }));
    const big = mapPauseError(`pause_blocked_by_bookings ${JSON.stringify(rows)}`);
    expect(big.kind).toBe('blocked');
    expect(big.nights).toHaveLength(100);
  });
  it('W8b: still other when malformed (null id with no date, non-string id, null row)', () => {
    for (const raw of [
      'pause_blocked_by_bookings [{"occurrence_id":null}]',
      'pause_blocked_by_bookings [{"date":null,"occurrence_id":null}]',
      'pause_blocked_by_bookings [{"date":"2027-02-06","occurrence_id":5}]',
      'pause_blocked_by_bookings [{"date":"2027-02-06"}]',
      'pause_blocked_by_bookings [null]',
    ]) expect(mapPauseError(raw)).toEqual({ kind: 'other' });
  });
  it('W8b: back_on_not_after_old (Push back to an earlier or same day) -> date', () => {
    expect(mapPauseError('invalid_payload: back_on_not_after_old').kind).toBe('date');
  });
});
