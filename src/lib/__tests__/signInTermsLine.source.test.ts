// B46: whoever makes an account sees the terms line and has it recorded. Every place that can email a first sign-in code
// must draw the line AND call acceptTerms(), or be on EXCEPTIONS with the reason. A new caller fails until it does either.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../..');
type Files = Record<string, string>;

/** Shared senders draw nothing themselves: each screen using one is checked instead. `use` finds a use that can make an account. */
const SHARED: Record<string, RegExp> = {
  'modules/organiser/shared/components/EmailCodeProof.tsx': /<EmailCodeProof\b(?:(?!\/>)[\s\S])*\bcreateUser\b/,
  'hooks/useEmailCodeSignIn.ts': /\buseEmailCodeSignIn\(\{/,
  'modules/admin-organisers/join/joinApi.ts': /\bsendJoinCode\(/,
};
/** The line and the record sit in two files: the code step draws the line, the screens round it record. */
const RECORDED_BY: Record<string, string[]> = {
  'modules/organiser/doors/screens.tsx': ['modules/organiser/doors/DoorPage.tsx', 'modules/organiser/doors/ClaimDoor.tsx'],
  'components/MagicLinkConfirmation.tsx': ['pages/Auth.tsx'],
};
const EXCEPTIONS: Record<string, string> = {
  'modules/organiser/claim-link/ClaimLinkPage.tsx': 'the old claim screen, only drawn with organiserDoor off; ClaimDoor replaces it',
};

const LINE = /<ConsentLine\b|<(?:DoorPanel|SignInPanel)\s+consent\b|<SignInBox\b|<SignInPanel\b|href=\{TERMS_PATH\}/;
const RECORD = /\bacceptTerms\(\)/;
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** Senders whose every call is a literal `shouldCreateUser: false` never make an account. */
const canCreate = (text: string) => (text.match(/\.signInWithOtp\(/g) ?? []).length > (text.match(/shouldCreateUser: false/g) ?? []).length;

function missing(files: Files): string[] {
  const out: string[] = [];
  for (const [path, raw] of Object.entries(files)) {
    const text = code(raw);
    const direct = /\.signInWithOtp\(/.test(text) && canCreate(text) && !(path in SHARED);
    const shared = Object.entries(SHARED).some(([home, use]) => path !== home && use.test(text));
    if ((!direct && !shared) || path in EXCEPTIONS) continue;
    if (!LINE.test(text)) out.push(`${path}: no terms line`);
    const recorders = RECORDED_BY[path] ?? [path];
    for (const r of recorders) if (!RECORD.test(code(files[r] ?? ''))) out.push(`${path}: no acceptTerms() in ${r}`);
  }
  return out;
}

const all: Files = {};
for (const f of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
  const path = relative(SRC, join(SRC, f)).replace(/\\/g, '/');
  if (/\.tsx?$/.test(path) && !/__tests__|\.test\.tsx?$|\.d\.ts$/.test(path)) all[path] = readFileSync(join(SRC, f), 'utf8');
}

describe('the terms line on every sign-in that can make an account', () => {
  it('every caller in src draws it and records it, or is a named exception', () => { expect(missing(all)).toEqual([]); });
  it('the named files still exist and still send a code (no stale entry)', () => {
    for (const path of Object.keys(SHARED)) expect(code(all[path] ?? ''), path).toMatch(/\.signInWithOtp\(/);
    for (const path of [...Object.keys(RECORDED_BY), ...Object.keys(EXCEPTIONS)]) expect(Object.values(SHARED).some((use) => use.test(code(all[path] ?? ''))), path).toBe(true);
  });
  it.each([
    ['a direct call, createUser in a variable', "await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: make } });"],
    ['a direct call, default options', 'await supabase.auth.signInWithOtp({ email });'],
    ['the shared code box', '<EmailCodeProof email={email} returnTo="/x" createUser={!user} onProven={() => go()} />'],
    ['the shared hook', 'const auth = useEmailCodeSignIn({ mode });'],
    ['only named in a comment', "// <ConsentLine /> acceptTerms()\nawait supabase.auth.signInWithOtp({ email });"],
  ])('a new caller without it fails: %s', (_n, body) => {
    expect(missing({ ...all, 'pages/New.tsx': body })).toEqual(['pages/New.tsx: no terms line', 'pages/New.tsx: no acceptTerms() in pages/New.tsx']);
  });
  it('a new caller with only the line, or only the record, fails; with both it passes; a sign-in that makes no account is left alone', () => {
    const send = 'await supabase.auth.signInWithOtp({ email });';
    expect(missing({ ...all, 'pages/New.tsx': `${send} <ConsentLine />` })).toHaveLength(1);
    expect(missing({ ...all, 'pages/New.tsx': `${send} void acceptTerms();` })).toHaveLength(1);
    expect(missing({ ...all, 'pages/New.tsx': `${send} <ConsentLine /> void acceptTerms();` })).toEqual([]);
    expect(missing({ ...all, 'pages/New.tsx': 'supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });' })).toEqual([]);
  });
});
