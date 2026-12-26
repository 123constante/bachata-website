/** hunt wave 3, B40: how long Resend waits is one number, in src/lib/auth-otp-routing.ts. */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');
const OWNER = join('src', 'lib', 'auth-otp-routing.ts');
/** A named resend / cooldown constant set to a number. */
const OWN_NUMBER = /\b(?:const|let|var)\s+\w*(?:resend|cooldown)\w*\s*(?::\s*number\s*)?=\s*\d/i;

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = join(dir, e.name);
  if (e.isDirectory()) return e.name === '__tests__' ? [] : files(p);
  return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
});

describe('resend wait', () => {
  it('the pattern catches a private copy', () => {
    expect(OWN_NUMBER.test('export const RESEND_COOLDOWN_SECONDS = 30;')).toBe(true);
    expect(OWN_NUMBER.test('const [cooldown, setCooldown] = useState(0);')).toBe(false);
  });
  it('no file but auth-otp-routing.ts sets its own', () => {
    const own = files(SRC).filter((f) => OWN_NUMBER.test(readFileSync(f, 'utf8'))).map((f) => relative(process.cwd(), f));
    expect(own).toEqual([OWNER]);
  });
});
