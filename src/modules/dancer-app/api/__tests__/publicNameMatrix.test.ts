import { describe, expect, it } from 'vitest';
import { NO_NAME_YET, ownPublicName } from '../publicName';

type V = string | null;
const mk = (display_name: V, hide: boolean, first_name: V, surname: V) =>
  ({ display_name, first_name, surname, hide_surname_publicly: hide }) as never;

// Rule: typed display name wins. Hidden surname: it shows as typed unless it holds part of the
// surname (or there is no surname to check), then first_name, else its first word.
// blank/whitespace/null display = not set -> first + surname (surname dropped while hidden).
const expected = (display: V, hide: boolean, first: V, surname: V): string => {
  const d = display && display.trim() ? display.trim() : null;
  const f = first && first.trim() ? first.trim() : null;
  const s = surname && surname.trim() ? surname.trim() : null;
  const shows = !s || d?.toLowerCase().includes(s.toLowerCase());
  if (d) return hide && shows ? (f ?? d.split(' ')[0]) : d;
  const full = [f, hide ? null : s].filter(Boolean).join(' ');
  return full || NO_NAME_YET;
};

const displays: V[] = ['Ricky Ray', 'Ricky Raymond', '', '   ', null];
const firsts: V[] = ['Rick', null];
const surnames: V[] = ['Raymond', null];

describe('ownPublicName matrix (display name wins)', () => {
  for (const d of displays)
    for (const hide of [true, false])
      for (const f of firsts)
        for (const s of surnames) {
          const want = expected(d, hide, f, s);
          it(`display=${JSON.stringify(d)} hide=${hide} first=${f} surname=${s} -> ${want}`, () => {
            expect(ownPublicName(mk(d, hide, f, s))).toBe(want);
          });
        }

  it('July: typed display name beats first + surname', () => {
    expect(ownPublicName(mk('July', false, 'Selma Julieta', 'Salazar'))).toBe('July');
  });
  it('hidden surname with no first name cuts display to its first word', () => {
    expect(ownPublicName(mk('Ricky Raymond', true, null, 'Raymond'))).toBe('Ricky');
  });
  // Literal values = what the PUBLIC PAGE shows (SQL public_name, then the reader drops blanks), not the helper above.
  it.each([
    ['Ricky', false, 'Rick', 'Raymond', 'Ricky'],
    ['  Ricky  ', true, null, null, 'Ricky'],
    ['\t', false, 'Rick', 'Raymond', 'Rick Raymond'],
    ['Ricky Ray', true, 'Rick', 'Raymond', 'Ricky Ray'],
    ['Ricky Raymond', true, 'Rick', 'Raymond', 'Rick'],
    ['Ricky Raymond', true, '\t', 'Raymond', NO_NAME_YET],
    ['DJ Jose', true, 'Ana', 'Jos\u00e9', 'Ana'],
    ['Ana Sorensen', true, 'Ana', 'S\u00f8rensen', 'Ana'],
    ['Ana Lukasz', true, 'Ana', '\u0141ukasz', 'Ana'],
    ['Ana Weiss', true, 'Ana', 'Wei\u00df', 'Ana'],
    ['La Reina', true, 'Ana', 'Jos\u00e9', 'La Reina'],
    ['Ana Garc\u00eda', true, 'Ana', 'de Garcia-Lopez', 'Ana'],
    ['Ana L\u00f3pez', true, 'Ana', 'Garcia Lopez', 'Ana'],
    ['La Reina', true, 'Ana', 'Garcia Lopez', 'La Reina'],
    ['La Reina', true, 'Ana', null, 'Ana'],
    ['La Reina', true, 'Ana', ' - ', 'Ana'],
    ['\u2728', true, 'Ana', 'Ruiz', 'Ana'],
  ] as const)('pinned: %j hide=%s -> %s', (d, hide, f, s, want) => {
    expect(ownPublicName(mk(d, hide, f, s))).toBe(want);
  });
  it('nothing at all', () => {
    expect(ownPublicName(mk(null, false, null, null))).toBe(NO_NAME_YET);
  });
});
