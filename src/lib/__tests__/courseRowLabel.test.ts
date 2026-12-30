import { describe, expect, it } from 'vitest';
import { courseRowLabel, metaCourse } from '@/lib/courseRowLabel';

const TODAY = '2026-12-29';
const started = { class_no: 3, class_count: 6, first_date: '2026-12-15', pattern: 'week' };
const future = { class_no: 1, class_count: 6, first_date: '2027-01-05' };
const DOT = ' \u00b7 ';

describe('courseRowLabel', () => {
  it.each([
    ['weekly, not started', { ...future, pattern: 'week' }, `Course${DOT}starts Tue 5 Jan`, '6 classes, one a week'],
    ['fortnightly', { ...future, pattern: 'fortnight' }, `Course${DOT}starts Tue 5 Jan`, '6 classes, every 2 weeks'],
    ['monthly', { ...future, pattern: 'month' }, `Course${DOT}starts Tue 5 Jan`, '6 classes, one a month'],
    ['picked dates', { ...future, pattern: 'picked' }, `Course${DOT}starts Tue 5 Jan`, '6 classes'],
    ['unknown pattern', { ...future, pattern: 'odd' }, `Course${DOT}starts Tue 5 Jan`, undefined],
    ['inherited key as pattern', { ...future, pattern: 'toString' }, `Course${DOT}starts Tue 5 Jan`, undefined],
    ['not started, no count', { first_date: '2027-01-05', pattern: 'week' }, `Course${DOT}starts Tue 5 Jan`, undefined],
    ['open', { ...started, join_state: 'open' }, `Course${DOT}class 3 of 6`, 'You can still join'],
    ['until', { ...started, join_state: 'until', join_by: '2027-01-07' }, `Course${DOT}class 3 of 6`, 'Join by Thu 7 Jan'],
    ['until, no date', { ...started, join_state: 'until' }, `Course${DOT}class 3 of 6`, undefined],
    ['until, date gone', { ...started, join_state: 'until', join_by: '2026-12-01' }, `Course${DOT}class 3 of 6`, undefined],
    ['one class', { ...started, join_state: 'one_class' }, `Course${DOT}class 3 of 6`, 'You can still book one class'],
    ['closed', { ...started, join_state: 'closed' }, `Course${DOT}class 3 of 6`, 'Closed to new people'],
    ['drop in', { ...started, join_state: 'drop_in' }, `Course${DOT}class 3 of 6`, 'Drop in any time'],
    ['no join state', started, `Course${DOT}class 3 of 6`, undefined],
    ['starts today is running', { ...started, first_date: TODAY, class_no: 1 }, `Course${DOT}class 1 of 6`, undefined],
    ['no class_no', { ...started, class_no: undefined }, 'Course', undefined],
    ['extra class', { ...started, is_extra: true }, 'Course', undefined],
    ['empty object', {}, 'Course', undefined],
    ['odd values', { class_no: 'x', class_count: -1, first_date: 'soon', join_state: 5, pattern: 3 }, 'Course', undefined],
    ['unreal date', { first_date: '2027-13-45' }, 'Course', undefined],
    ['class past the count', { ...started, class_no: 9 }, 'Course', undefined],
  ])('%s', (_name, course, one, two) => {
    const label = courseRowLabel(course, TODAY);
    expect(label?.one).toBe(one);
    expect(label?.two).toBe(two);
  });

  it.each([null, undefined, 'course', 3, true, []])('%j is a plain row', (course) => {
    expect(courseRowLabel(course, TODAY)).toBeNull();
  });

  it('metaCourse reads the key and survives odd meta_data', () => {
    expect(metaCourse({ course: started })).toBe(started);
    expect(metaCourse(null)).toBeUndefined();
    expect(metaCourse('x')).toBeUndefined();
  });
});
