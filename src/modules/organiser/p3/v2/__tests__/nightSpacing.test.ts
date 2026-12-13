import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', 'nightBody.css'), 'utf8');
const fixture = readFileSync(join(__dirname, '..', '..', 'r4', '__fixtures__', 'eventFixture.tsx'), 'utf8');

describe('ev r6 A: night spacing is the base rule, fixture roles are real words', () => {
  it('base rules match the frozen mockup', () => {
    expect(css).toMatch(/\.nb-root \{[^}]*margin: 0;/);
    expect(css).toMatch(/\.nnt-open \{[^}]*min-height: 0;/);
    expect(css).toMatch(/\.nb-chips \{[^}]*margin: 4px 0 0;/);
    expect(css).toMatch(/\.nb-root \.nnt-party \.nnt-open \{ min-height: 60px; \}/);
  });
  it('no every-shell spacing overrides remain', () => {
    expect(css).not.toContain("data-testid='every-shell'");
  });
  it('fixture people carry the PeopleRole words', () => {
    expect(fixture).toContain("role: type === 'dj' ? 'djing' : 'teaching'");
    expect(fixture).toContain("p3RemovedDay: 'Friday'");
  });
});
