import { describe, expect, it } from 'vitest';
import { flags } from '../featureFlags';

describe('flags.venueAdd', () => {
  it('is off by default when VITE_ENABLE_VENUE_ADD is not set', () => {
    expect(flags.venueAdd).toBe(false);
  });
});
