// One rule for secret-looking path parts: a run of 32+ hex characters is a link token, never logged.
export const LONG_HEX_RE = /[0-9a-f]{32,}/gi;
export const scrubPathSecrets = (path: string): string => path.replace(LONG_HEX_RE, '<token>');
