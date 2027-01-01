import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A course whose classes are all still to come must not ask what level the
// dancing was. Source-level guard: BentoPage is too heavy to mount here.
const src = readFileSync(new URL('../BentoPage.tsx', import.meta.url), 'utf8');

describe('BentoPage level card and a course not yet started', () => {
  it('leaves the card out until a class date is behind us', () => {
    expect(src).toMatch(/\{!\(isMultiDateType && snapshot\?\.course\?\.classes\.length && snapshot\.course\.classes\.every\(\(c\) => c\.date >= londonTodayKey\(\)\)\) && <LevelSlot/);
  });
});
