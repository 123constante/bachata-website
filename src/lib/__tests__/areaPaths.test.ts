import { describe, expect, it } from 'vitest';
import { isRoleAreaPath } from '@/lib/areaPaths';

describe('isRoleAreaPath: the four teacher and DJ screens that draw their own bar', () => {
  it.each<[string, boolean]>([
    ['/account/t', true], ['/account/t/', true], ['/account/T', true],
    ['/account/t/details', true], ['/account/t/details/', true], ['/Account/T/Details', true],
    ['/account/dj', true], ['/account/DJ/', true], ['/account/dj/details', true], ['/account/dj/details/', true],
    ['/account', false], ['/account/', false], ['/account/areas', false],
    ['/account/t/lessons', false], ['/account/dj/lessons', false], ['/account/t/details/more', false],
    ['/account/tickets', false], ['/account/djs', false], ['/account/dancer', false], ['/x/account/t', false],
    ['/app', false], ['/', false], ['', false],
  ])('%s: %s', (path, want) => expect(isRoleAreaPath(path)).toBe(want));
});
