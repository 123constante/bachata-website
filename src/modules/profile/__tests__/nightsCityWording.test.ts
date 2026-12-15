import { describe, expect, it } from 'vitest';
import { upcomingWording } from '../nightsCardModel';

describe('city + cap wording (one shared mapping)', () => {
  it('upcomingWording', () => {
    expect(upcomingWording(13)).toEqual({ capLine: null, showMoreLabel: 'Show more events' });
    expect(upcomingWording(20)).toEqual({ showMoreLabel: 'Show more events', capLine: 'Showing the next 20 events' });
  });
});
