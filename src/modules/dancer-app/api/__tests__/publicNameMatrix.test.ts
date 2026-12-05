import { describe, expect, it } from 'vitest';
import { NO_NAME_YET, ownInitial, ownPublicName } from '../publicName';

type V = string | null;
const mk = (display_name: V, hide: boolean, first_name: V, surname: V) =>
  ({ display_name, first_name, surname, hide_surname_publicly: hide }) as never;

// Rule: typed display name wins (hidden surname: first_name, else its first word);
// blank/whitespace/null display = not set -> first + surname (surname dropped while hidden).
const expected = (display: V, hide: boolean, first: V, surname: V): string => {
  const d = display && display.trim() ? display.trim() : null;
  const f = first && first.trim() ? first.trim() : null;
  const s = surname && surname.trim() ? surname.trim() : null;
  if (d) return hide ? (f ?? d.split(' ')[0]) : d;
  const full = [f, hide ? null : s].filter(Boolean).join(' ');
  return full || NO_NAME_YET;
};

const displays: V[] = ['Ricky Ray', '', '   ', null];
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
            expect(ownInitial(mk(d, hide, f, s))).toBe(want === NO_NAME_YET ? '?' : want[0].toUpperCase());
          });
        }

  it('July: typed display name beats first + surname', () => {
    expect(ownPublicName(mk('July', false, 'Selma Julieta', 'Salazar'))).toBe('July');
    expect(ownInitial(mk('July', false, 'Selma Julieta', 'Salazar'))).toBe('J');
  });
  it('hidden surname with no first name cuts display to its first word', () => {
    expect(ownPublicName(mk('Ricky Ray', true, null, 'Raymond'))).toBe('Ricky');
  });
  // Literal values = what the PUBLIC PAGE shows (SQL public_name, then the reader drops blanks), not the helper above.
  it.each([
    ['Ricky', false, 'Rick', 'Raymond', 'Ricky'],
    ['  Ricky  ', true, null, null, 'Ricky'],
    ['\t', false, 'Rick', 'Raymond', 'Rick Raymond'],
    ['Ricky Ray', true, 'Rick', 'Raymond', 'Rick'],
    ['Ricky Ray', true, '\t', 'Raymond', NO_NAME_YET],
  ] as const)('pinned: %j hide=%s -> %s', (d, hide, f, s, want) => {
    expect(ownPublicName(mk(d, hide, f, s))).toBe(want);
  });
  it('nothing at all', () => {
    expect(ownPublicName(mk(null, false, null, null))).toBe(NO_NAME_YET);
    expect(ownInitial(mk(null, false, null, null))).toBe('?');
  });
});
