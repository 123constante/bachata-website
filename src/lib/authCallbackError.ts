/** The auth server's refusal of an emailed link, read from the address it came back on. */
export type AuthLinkError = 'expired' | 'invalid';

/** The server puts the refusal in the hash (implicit flow) or the query. null = the address carries none. */
export const readAuthLinkError = ({ hash, search }: { hash: string; search: string }): AuthLinkError | null => {
  for (const part of [hash.replace(/^#/, ''), search]) {
    const params = new URLSearchParams(part);
    const error = params.get('error');
    const code = params.get('error_code');
    if (!error && !code) continue;
    // A used link and a run-out one are answered alike: access_denied, usually with otp_expired.
    return code === 'otp_expired' || (!code && error === 'access_denied') ? 'expired' : 'invalid';
  }
  return null;
};
