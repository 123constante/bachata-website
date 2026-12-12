import { describe, expect, it } from 'vitest';
import { upcomingWording } from '../nightsCardModel';

describe('city + cap wording (one shared mapping)', () => {
  it('upcomingWording', () => {
    expect(upcomingWording(13)).toMatchObject({ capped: false, headingCount: '13 dates', capLine: null, showMoreLabel: 'Show more events' });
    expect(upcomingWording(1).headingCount).toBe('1 date');
    expect(upcomingWording(20)).toMatchObject({ capped: true, headingCount: null, showMoreLabel: 'Show more events', capLine: 'Showing the next 20 events' });
  });
});
