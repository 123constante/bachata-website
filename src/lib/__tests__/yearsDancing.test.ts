import { describe, expect, it } from 'vitest';
import { ladderRows, rowForStartYear, startYearForRow, validStartYear, yearsAgo, yearsDancingText } from '../yearsDancing';

const NOW = new Date().getFullYear();

describe('yearsDancingText (relative to the browser year)', () => {
  const cases: Array<[unknown, string | null]> = [
    [NOW, 'Under 1 year'],
    [NOW - 1, '1 year'],
    [NOW - 2, '2 years'],
    [NOW - 26, `${26} years`],
    [1950, `${NOW - 1950} years`],
    [1949, null],
    [NOW + 1, null],
    [2026.5, null],
    ['2020', null],
    [null, null],
    [undefined, null],
    [NaN, null],
    [Infinity, null],
  ];
  it.each(cases)('stored %s -> %s', (stored, text) => {
    expect(yearsDancingText(stored)).toBe(text);
  });
  it('never prints 0', () => {
    for (const y of [NOW, NOW - 1, 1950]) expect(yearsDancingText(y)).not.toMatch(/(^|\s)0(\s|$)/);
  });
});

describe('with now = 2026', () => {
  const cases: Array<[unknown, string | null]> = [
    [2026, 'Under 1 year'],
    [2025, '1 year'],
    [2024, '2 years'],
    [2000, '26 years'],
    [1950, '76 years'],
    [1949, null],
    [2027, null],
  ];
  it.each(cases)('stored %s -> %s', (stored, text) => {
    expect(yearsDancingText(stored, 2026)).toBe(text);
  });
  it('a future "now" is clamped to the browser year', () => {
    expect(validStartYear(NOW + 1, NOW + 5)).toBeNull();
    expect(yearsAgo(NOW, NOW + 5)).toBe(0);
  });
  it('January rollover: same stored year, now + 1 -> number grows by one', () => {
    expect(yearsDancingText(2020, 2026)).toBe('6 years');
    expect(yearsDancingText(2020, 2025)).toBe('5 years');
    expect(yearsAgo(2025, 2026)).toBe(1);
    expect(yearsAgo(2025, 2025)).toBe(0);
  });
  it('rows: 77, exact first and last, year = now - n', () => {
    const rows = ladderRows(2026);
    expect(rows).toHaveLength(77);
    expect(rows[0]).toEqual({ n: 0, label: 'Less than a year', year: 2026 });
    expect(rows[1]).toEqual({ n: 1, label: '1 year ago', year: 2025 });
    expect(rows[76]).toEqual({ n: 76, label: '76 years ago', year: 1950 });
  });
  it('old stored 4 and 8 years ago map to rows 4 and 8', () => {
    expect(rowForStartYear(2022, 2026)).toBe(4);
    expect(rowForStartYear(2018, 2026)).toBe(8);
    expect(startYearForRow(4, 2026)).toBe(2022);
    expect(startYearForRow(12, 2026)).toBe(2014);
  });
  it('invalid stored values have no row', () => {
    for (const y of [1949, 2027, 2026.5, '2020', null, NaN]) expect(rowForStartYear(y, 2026)).toBeNull();
  });
});
