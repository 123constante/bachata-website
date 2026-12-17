import { describe, expect, it } from 'vitest';
import { addedLabel } from '@/lib/signinEmails';

describe('addedLabel', () => {
  it('same London day is "Added today" (summer, BST)', () => {
    const now = new Date('2026-07-16T22:59:00Z'); // 23:59 London
    expect(addedLabel('2026-07-15T23:00:00Z', now)).toBe('Added today'); // 00:00 London 16 Jul
  });
  it('one minute before London midnight is the previous day', () => {
    const now = new Date('2026-07-16T10:00:00Z');
    expect(addedLabel('2026-07-15T22:59:00Z', now)).toBe('Added 15 Jul'); // 23:59 London 15 Jul
  });
  it('winter: London midnight equals UTC midnight', () => {
    const now = new Date('2026-12-17T00:05:00Z');
    expect(addedLabel('2026-12-17T00:00:00Z', now)).toBe('Added today');
    expect(addedLabel('2026-12-16T23:59:00Z', now)).toBe('Added 16 Dec');
  });
  it('unreadable date', () => {
    expect(addedLabel('nope')).toBe('Added');
  });
});
