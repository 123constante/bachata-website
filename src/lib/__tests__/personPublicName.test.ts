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
    ['display name that is an id', { entity_id: 'x1', display_name: '0f8fad5b-d9cb-469f-a165-70867728950e', first_name: 'Ana' }, 'Ana'],
  ])('%s', (_label, row, expected) => {
    expect(personPublicName(row)).toBe(expected);
  });
});
