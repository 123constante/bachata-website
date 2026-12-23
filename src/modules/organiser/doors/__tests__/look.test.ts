// look.css overrides tokens the other organiser screens use too: every selector must sit under the door's own root class.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const selectors = (css: string): string[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(',')).map((s) => s.trim());
const strays = (css: string) => selectors(css).filter((s) => !/^\.org-door(\s|$)/.test(s));

it('every selector of look.css starts with the root class', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/modules/organiser/doors/look.css'), 'utf8');
  expect(selectors(css).length).toBeGreaterThan(60);
  expect(strays(css)).toEqual([]);
  expect(css).not.toContain('@');
});
it('the check can fail', () => expect(strays('.org-door .a, .p3-ob { x: 1 } .org-doorway { y: 2 }')).toEqual(['.p3-ob', '.org-doorway']));
