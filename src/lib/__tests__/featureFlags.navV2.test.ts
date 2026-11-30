import { describe, expect, it } from 'vitest';
import { flags } from '../featureFlags';

describe('flags.navV2', () => {
  it('is off by default when VITE_ENABLE_NAV_V2 is not set', () => {
    expect(flags.navV2).toBe(false);
  });
});
