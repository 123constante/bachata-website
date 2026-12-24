import { describe, expect, it } from 'vitest';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { normalizeLink } from '@/modules/vendor/utils';
import { NO_EXTRAS, buildPublicDancerPage } from '@/modules/dancer-app/public-page/model';

// A typed link whose scheme has capitals must not get a second https:// in front.
describe('typed links with capitals in the scheme', () => {
  it('dancer profile: instagram, facebook and website are kept', () => {
    const view = mapDancerPublicProfile({
      id: 'd1',
      instagram: 'Https://instagram.com/ana',
      facebook: 'HTTPS://facebook.com/ana',
      website_url: 'Http://ana.dance',
    } as never);
    expect(view.connectLinks).toMatchObject({
      instagram: 'Https://instagram.com/ana',
      facebook: 'HTTPS://facebook.com/ana',
      website: 'Http://ana.dance',
    });
  });

  it('vendor link is kept', () => {
    expect(normalizeLink('Https://shop.example')).toBe('Https://shop.example');
    expect(normalizeLink('shop.example')).toBe('https://shop.example');
  });

  it('dancer page: the handle is read from the link, not from its scheme', () => {
    const connectLinks = { instagram: 'Https://instagram.com/ana', facebook: 'HTTPS://facebook.com/ana.d', website: null, email: null };
    const { contacts } = buildPublicDancerPage(
      { connectLinks, displayName: 'Ana', yearsDancing: null, favoriteStyles: [], partnerPracticeGoals: [], partnerSearchLevel: [], favoriteSongs: [], achievements: [] } as never,
      NO_EXTRAS,
    );
    expect(contacts.map((c) => c.label)).toEqual(['@ana', 'facebook.com/ana.d']);
  });
});
