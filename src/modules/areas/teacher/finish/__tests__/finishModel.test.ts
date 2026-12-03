import { describe, expect, it } from 'vitest';
import { flags } from '@/lib/featureFlags';
import {
  buildAboutDelta, buildPhotoCityDelta, needsFinish, pageLine, refusalFor, suggestedWhatsapp,
  type AboutForm, type FinishPerson,
} from '../finishModel';

const cur: FinishPerson = { bio: null, instagram: null, website_url: null, whatsapp: null, show_whatsapp_publicly: false, hide_surname_publicly: false, avatar_url: null, based_city_id: null };
const form: AboutForm = { bio: '', instagram: '', website: '', whatsapp: '', whatsappChoice: 'none', showContact: false, hideSurname: false };

describe('teacher finish model', () => {
  it('flag ships off', () => { expect(flags.teacherAdminClaim).toBe(false); });
  it('banner when bio, photo or city missing', () => {
    expect(needsFinish(cur)).toBe(true);
    expect(needsFinish({ bio: 'x', avatar_url: 'https://a/b.jpg', based_city_id: 'c' })).toBe(false);
    expect(needsFinish({ bio: 'x', avatar_url: 'https://a/b.jpg', based_city_id: null })).toBe(true);
  });
  it('page line says live only with photo and city', () => {
    expect(pageLine({ avatar_url: 'u', based_city_id: 'c' })).toBe('Your page is live');
    expect(pageLine({ avatar_url: 'u', based_city_id: null })).toBe('Your page is hidden: add a photo and city');
  });
  it('contact autofill: dancer whatsapp, then phone, then person phone; blank = none', () => {
    expect(suggestedWhatsapp({ whatsapp: ' +44 7700 900123 ', phone: '1' })).toBe('+44 7700 900123');
    expect(suggestedWhatsapp({ whatsapp: null, phone: '', personContactPhone: '+34 600 000 000' })).toBe('+34 600 000 000');
    expect(suggestedWhatsapp({})).toBeNull();
  });
  it('organiser contact_phone is never an input', () => {
    // a stray organiser field on the source object is ignored by construction
    const src = { organiser_contact_phone: '+1 999', contact_phone_org: '+1 998' } as unknown as Parameters<typeof suggestedWhatsapp>[0];
    expect(suggestedWhatsapp(src)).toBeNull();
  });
  it('untouched form sends nothing', () => { expect(buildAboutDelta(form, cur)).toEqual({}); });
  it('whatsapp is never sent unless confirmed or typed', () => {
    const d = buildAboutDelta({ ...form, whatsapp: '+44 7700 900123', whatsappChoice: 'none', showContact: true }, cur);
    expect(d).not.toHaveProperty('whatsapp');
  });
  it('confirmed number is sent with show-publicly default off', () => {
    expect(buildAboutDelta({ ...form, whatsapp: '+44 7700 900123', whatsappChoice: 'confirmed' }, cur))
      .toEqual({ whatsapp: '+44 7700 900123' });
  });
  it('sends only changed keys', () => {
    const d = buildAboutDelta({ ...form, bio: ' Hi ', instagram: 'me', hideSurname: true }, cur);
    expect(d).toEqual({ bio: 'Hi', instagram: 'me', hide_surname_publicly: true });
  });
  it('photo and city delta is diff-first', () => {
    expect(buildPhotoCityDelta('https://a/b.jpg', 'c1', { avatar_url: null, based_city_id: null })).toEqual({ avatar_url: 'https://a/b.jpg', based_city_id: 'c1' });
    expect(buildPhotoCityDelta('https://a/b.jpg', 'c1', { avatar_url: 'https://a/b.jpg', based_city_id: 'c1' })).toEqual({});
    expect(buildPhotoCityDelta('', '', { avatar_url: null, based_city_id: null })).toEqual({});
  });
  it('refusal messages are plain and keep input', () => {
    expect(refusalFor('bio_has_link').field).toBe('bio');
    expect(refusalFor('invalid_whatsapp').field).toBe('whatsapp');
    expect(refusalFor('whatsapp_not_allowed').text).toMatch(/kept/);
    expect(refusalFor('city_required').field).toBe('city');
    expect(refusalFor('TypeError: Failed to fetch').text).toMatch(/kept/);
    expect(refusalFor('boom').text).toMatch(/kept/);
  });
});
