import { describe, expect, it } from 'vitest';
import { reasonCopy } from '../promo/promoModel';

describe('promo code money refusals', () => {
  it('not_owner_or_admin: owner makes or changes, a manager can still switch off', () => {
    const words = reasonCopy('not_owner_or_admin');
    expect(words).toMatch(/^Only the owner can make or change a discount code\./);
    expect(words).toMatch(/can still switch one off/);
  });

  it('not_authorised no longer says a manager can make codes', () => {
    expect(reasonCopy('not_authorised')).not.toMatch(/manager[^.]*can (make|change)/);
  });
});
