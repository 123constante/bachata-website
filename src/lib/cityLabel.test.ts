import { describe, expect, it } from 'vitest';
import { cityLabel } from './cityLabel';

describe('cityLabel', () => {
  const names = ['Córdoba', 'Córdoba', 'London'];
  it('adds the country to same-named cities', () => expect(cityLabel('Córdoba', 'Spain', names)).toBe('Córdoba, Spain'));
  it('leaves a name that appears once alone', () => expect(cityLabel('London', 'United Kingdom', names)).toBe('London'));
  it('shows the name when the country is unknown', () => expect(cityLabel('Córdoba', undefined, names)).toBe('Córdoba'));
});
