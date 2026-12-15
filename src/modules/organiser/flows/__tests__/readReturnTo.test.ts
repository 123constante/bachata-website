import { describe, expect, it } from 'vitest';
import { readReturnTo } from '../doneState';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';

const q = (v: string) => `?returnTo=${encodeURIComponent(v)}`;

describe('readReturnTo: only a same-site path survives', () => {
  it('keeps a same-site path', () => {
    expect(readReturnTo(q(ORG_PATHS.events))).toBe(ORG_PATHS.events);
  });
  it('is null with no returnTo', () => {
    expect(readReturnTo('')).toBeNull();
  });
  it.each(['https://evil.example/x', '//evil.example', '/\\evil.example', 'javascript:alert(1)'])('drops %s', (v) => {
    expect(readReturnTo(q(v))).toBeNull();
  });
  it('drops Done itself', () => {
    expect(readReturnTo(q(ORG_PATHS.done))).toBeNull();
  });
});
