import { describe, it, expect } from 'vitest';
import { contentSecurityPolicy } from '../app/csp';

const scriptSrc = contentSecurityPolicy('abc')
  .split(';')
  .map((d) => d.trim())
  .find((d) => d.startsWith('script-src '))!
  .split(/\s+/);

describe('script-src for the self-hosted face detector', () => {
  it("admits 'wasm-unsafe-eval'", () => {
    expect(scriptSrc).toContain("'wasm-unsafe-eval'");
  });
  it("never has a bare 'unsafe-eval' or 'unsafe-inline'", () => {
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });
  it('has no jsdelivr host', () => {
    expect(scriptSrc.join(' ')).not.toMatch(/jsdelivr/);
  });
});
