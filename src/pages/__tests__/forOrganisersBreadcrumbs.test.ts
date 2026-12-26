// B106: PageBreadcrumb draws Home itself, so a page that lists it prints "Home > Home".
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });

describe('breadcrumbs', () => {
  it('no page hand-writes a Home crumb', () => {
    const bad = sources('src/pages').filter((f) => /\{\s*label:\s*['"]Home['"]/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
