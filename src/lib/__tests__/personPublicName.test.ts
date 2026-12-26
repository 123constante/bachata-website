import { describe, expect, it } from 'vitest';
import { personPublicName } from '../personPublicName';

describe('personPublicName', () => {
  it.each([
    ['display name set', { display_name: 'La Reina', first_name: 'Ana', surname: 'Ruiz' }, 'La Reina'],
    ['display name trimmed', { display_name: '  La Reina ', first_name: 'Ana', surname: 'Ruiz' }, 'La Reina'],
    ['display name blank', { display_name: '', first_name: 'Ana', surname: 'Ruiz' }, 'Ana Ruiz'],
    ['display name null', { display_name: null, first_name: 'Ana', surname: 'Ruiz' }, 'Ana Ruiz'],
    ['display name spaces only', { display_name: '   ', first_name: ' Ana ', surname: ' Ruiz ' }, 'Ana Ruiz'],
    ['no display_name field (cached row)', { first_name: 'Ana', surname: 'Ruiz' }, 'Ana Ruiz'],
    ['surname null', { first_name: 'Ana', surname: null }, 'Ana'],
    ['first name null', { first_name: null, surname: 'Ruiz' }, 'Ruiz'],
    ['display name alone', { display_name: 'La Reina', first_name: null, surname: null }, 'La Reina'],
    ['all empty', { display_name: '', first_name: ' ', surname: null }, null],
    ['no fields', {}, null],
  ])('%s', (_label, row, expected) => {
    expect(personPublicName(row)).toBe(expected);
  });
});
