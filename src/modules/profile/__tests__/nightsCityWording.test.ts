import { describe, expect, it } from 'vitest';
import { seriesCityLabel, upcomingWording } from '../nightsCardModel';

describe('city + cap wording (one shared mapping)', () => {
  it('seriesCityLabel', () => {
    expect(seriesCityLabel(['Leeds', 'Leeds'])).toBe('Leeds');
    expect(seriesCityLabel(['Leeds', 'York', 'Leeds'])).toBe('Leeds +1 city');
    expect(seriesCityLabel(['Leeds', 'York', 'Hull'])).toBe('Leeds +2 cities');
    expect(seriesCityLabel([null])).toBeNull();
  });
  it('upcomingWording', () => {
    expect(upcomingWording(13)).toMatchObject({ capped: false, headingCount: '13 dates', capLine: null, showMoreLabel: 'Show more events' });
    expect(upcomingWording(1).headingCount).toBe('1 date');
    expect(upcomingWording(20)).toMatchObject({ capped: true, headingCount: null, showMoreLabel: 'Show more events', capLine: 'Showing the next 20 events' });
  });
});
