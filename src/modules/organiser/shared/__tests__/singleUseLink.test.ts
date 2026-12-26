import { expect, it } from 'vitest';
import { ONE_PERSON_LINK, USED_SIGNED_OUT, linkState } from '../singleUseLink';

it('hunt_w3_b89_fixed: one shared line says a link is for one person', () => expect(ONE_PERSON_LINK).toBe('This link works for one person.'));
it.each([
  ['open', false, 'open'], ['open', true, 'open'],
  ['used', false, 'sign_in'], ['claimed', false, 'sign_in'],
  ['used', true, 'check_owner'], ['claimed', true, 'check_owner'],
  ['revoked', false, 'dead'], ['expired', false, 'dead'], ['invalid', false, 'dead'],
  ['revoked', true, 'dead'], ['expired', true, 'dead'], ['invalid', true, 'dead'],
])('hunt_w3_b90_fixed: %s, signed in %s: %s', (status, signedIn, want) => {
  expect(linkState(status, signedIn)).toBe(want);
  expect(USED_SIGNED_OUT.button).toBe('Sign in');
});
