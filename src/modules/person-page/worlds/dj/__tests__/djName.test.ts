import { describe, expect, it } from 'vitest';
import { djWorldView } from '../model';

const view = (row: Record<string, unknown>) => djWorldView({
  row, cityName: null, nationalityCode: null, links: { soundcloud: null, mixcloud: null, instagram: null, website: null, facebook: null },
  upcoming: [], past: [], pathname: '/djs/x', viewer: null,
});

describe('DJ world names', () => {
  it.each([
    ['no DJ name: the display name', { dj_name: null, display_name: 'La Reina', first_name: 'Ana', surname: 'Ruiz' }, 'La Reina', null],
    ['blank DJ name: the display name', { dj_name: '  ', display_name: 'La Reina', first_name: 'Ana', surname: null }, 'La Reina', null],
    ['no display_name field', { dj_name: null, first_name: 'Ana', surname: 'Ruiz' }, 'Ana Ruiz', null],
    ['DJ name set: unchanged', { dj_name: 'DJ Sol', display_name: 'DJ Sol', first_name: 'Ana', surname: 'Ruiz' }, 'Sol', 'Ana Ruiz'],
  ])('%s', (_label, row, big, small) => {
    expect(view(row)).toMatchObject({ big, small });
  });
});
