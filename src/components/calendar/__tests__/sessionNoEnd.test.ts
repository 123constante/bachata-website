import { describe, it, expect } from 'vitest';
import { formatTimeRange, transformCalendarEvents } from '@/components/calendar/calendarUtils';
import { programSessionItems } from '@/pages/Tonight';

describe('formatTimeRange', () => {
  it('start and end render as before', () => {
    expect(formatTimeRange('20:00', '23:00')).toBe('20:00 – 23:00');
  });
  it.each([null, undefined, ''])('no end (%s) prints start only, no dash', (end) => {
    expect(formatTimeRange('20:00', end)).toBe('20:00');
  });
});

describe('Tonight program mapping', () => {
  it('keeps a session with a start and no end, end is null', () => {
    const { classItems, minStr, maxStr } = programSessionItems([
      { type: 'class', start_time: '2026-12-09T19:00:00' },
      { type: 'class', start_time: '2026-12-09T20:00:00', end_time: '' },
    ]);
    expect(classItems).toHaveLength(2);
    expect(minStr(classItems, 'start_time')).toBe('2026-12-09T19:00:00');
    expect(maxStr(classItems, 'end_time')).toBeNull();
  });
  it('with ends behaves as before; end only from items that have one', () => {
    const { partyItems, maxStr } = programSessionItems([
      { type: 'party', start_time: '2026-12-09T21:00:00', end_time: '2026-12-10T02:00:00' },
      { type: 'party', start_time: '2026-12-09T22:00:00' },
    ]);
    expect(partyItems).toHaveLength(2);
    expect(maxStr(partyItems, 'end_time')).toBe('2026-12-10T02:00:00');
  });
});

describe('transformCalendarEvents with no end', () => {
  const row = (meta: unknown) => ({
    event_id: 'e1', name: 'N', instance_date: '2026-12-09', meta_data: meta, location: 'V',
  }) as never;
  it('program session without end: startTime set, endTime empty (not TBA/undefined)', () => {
    const [ev] = transformCalendarEvents([row({ program: [{ type: 'class', start: '19:00' }] })]);
    expect(ev).toBeTruthy();
    expect(ev.classStart).toBe('19:00');
    expect(ev.classEnd).toBeUndefined();
    expect(ev.startTime).toBe('19:00');
    expect(ev.endTime).toBe('');
  });
  it('program session with end unchanged', () => {
    const [ev] = transformCalendarEvents([row({ program: [{ type: 'class', start: '19:00', end: '21:00' }] })]);
    expect(ev.endTime).toBe('21:00');
  });
});
