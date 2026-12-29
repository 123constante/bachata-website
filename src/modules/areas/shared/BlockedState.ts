import { roleErrorCode } from './errorCopy';

export interface BlockedPaths {
  /** Where a person with no dancer profile finishes it. */
  dancerProfile: string;
  /** Where a signed-out person signs in. */
  signIn: string;
}

/** The blocking refusal among these errors, if any (no_profile wins: signing in again would not fix it). */
export function blockedCode(...errors: unknown[]): 'no_profile' | 'not_signed_in' | null {
  const codes = errors.map(roleErrorCode);
  if (codes.includes('no_profile')) return 'no_profile';
  if (codes.includes('not_signed_in')) return 'not_signed_in';
  return null;
}
