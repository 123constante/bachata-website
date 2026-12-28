import { describe, expect, it } from 'vitest';
import { isMissingFunction, mapTaughtRole } from '../teacherDancerApi';

describe('drawn Lead / Follow / Both map to stored words', () => {
  it.each<[string, string | null]>([
    ['Lead', 'Leader'], ['Follow', 'Follower'], ['Both', 'Both'],
    ['lead', 'Leader'], ['  FOLLOW ', 'Follower'], ['Leader', 'Leader'], ['Follower', 'Follower'],
    ['couple', null], ['', null],
  ])('%j -> %j', (drawn, want) => expect(mapTaughtRole(drawn)).toBe(want));
});

describe('missing function is detected, other errors are not', () => {
  it.each<[string, boolean]>([
    ['function public.my_profile_missing_v3() does not exist', true],
    ['Could not find the function public.x in the schema cache', true],
    ['PGRST202', true],
    ['permission denied for function x', false],
    ['not_signed_in', false],
  ])('%j', (msg, want) => expect(isMissingFunction(msg)).toBe(want));
});
