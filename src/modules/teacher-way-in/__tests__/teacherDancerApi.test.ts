import { describe, expect, it } from 'vitest';
import { isFunctionMissing } from '@/lib/missingFunction';
import { mapTaughtRole } from '../teacherDancerApi';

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
    ['Could not find the function public.my_profile_missing_v3 in the schema cache', true],
    ['PGRST202', true],
    ['column p.offers_private does not exist', false],
    ['relation "public.my_profile_missing_v3_cache" does not exist', false],
    ['function public.some_helper(uuid) does not exist', false],
    ['type "my_type" does not exist', false],
    ['permission denied for function x', false],
    ['not_signed_in', false],
  ])('%j', (msg, want) => expect(isFunctionMissing(msg, 'my_profile_missing_v3')).toBe(want));
});
