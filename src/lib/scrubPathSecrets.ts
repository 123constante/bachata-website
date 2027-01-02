// Secret-looking path parts are never logged: the token segment of a link route (raffle and invite tokens are not
// hex), and any run of 32+ hex characters. clientErrorReporter.ts holds a copy of both rules.
const TOKEN_ROUTE_RE = /(\/(?:raffle\/(?:door|win|gift)|claim\/(?:teacher-link|teacher|person)|claim|door\/join|join\/(?:a|class)|erase|export|invite|t)\/)(?!<)[^/?#\s"']+/g;
const LONG_HEX_RE = /[0-9a-f]{32,}/gi;
export const scrubPathSecrets = (path: string): string => path.replace(TOKEN_ROUTE_RE, '$1<token>').replace(LONG_HEX_RE, '<token>');
