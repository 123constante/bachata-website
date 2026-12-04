import { describe, expect, it, vi } from 'vitest';
import { saveWizardDancer, type RawSaveError } from '@/modules/organiser/wizard/dancerApi';
import { toFinishPerson } from '../FinishYourPage';

const rpcMock = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: rpcMock } }));
import { flags } from '@/lib/featureFlags';
import {
  PUBLIC_NOW_LINE, buildAboutDelta, buildPhotoCityDelta, needsFinish, pageLine, publicUnconfirmed, refusalFor, showContactBlocker, suggestedWhatsapp,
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
  it('contact autofill offers only the profile\'s own stored number', () => {
    expect(suggestedWhatsapp(' +44 7700 900123 ')).toBe('+44 7700 900123');
    expect(suggestedWhatsapp('  ')).toBeNull();
    expect(suggestedWhatsapp(null)).toBeNull();
  });
  it('real my_dancer_edit shape: organiser or other phone keys never become the suggestion', () => {
    const raw = { profile_id: 'p', other_roles: [], bio: null, whatsapp: null, phone: '+1 111', contact_phone: '+1 222', organiser_contact_phone: '+1 333' };
    expect(suggestedWhatsapp(toFinishPerson(raw).whatsapp)).toBeNull();
    expect(toFinishPerson({ ...raw, whatsapp: '+44 7700 900123' }).whatsapp).toBe('+44 7700 900123');
  });
  it('stored number, switch ticked, no confirm: nothing public is sent', () => {
    const stored = { ...cur, whatsapp: '+44 7700 900123' };
    expect(buildAboutDelta({ ...form, showContact: true }, stored)).toEqual({});
    expect(showContactBlocker('+44 7700 900123', 'none', '')).toBe('Confirm your number first');
    expect(showContactBlocker(null, 'none', '')).toBe('Add your WhatsApp number first');
    expect(showContactBlocker('+44 7700 900123', 'confirmed', '+44 7700 900123')).toBeNull();
    expect(buildAboutDelta({ ...form, whatsapp: '+44 7700 900123', whatsappChoice: 'confirmed', showContact: true }, stored))
      .toEqual({ show_whatsapp_publicly: true });
  });
  it('prod shape: public flag true with no number sends nothing', () => {
    expect(buildAboutDelta(form, { ...cur, show_whatsapp_publicly: true })).toEqual({});
  });
  it('real save path shows the right sentence and field for each server refusal', async () => {
    const cases: Array<[string, string | null, string, string | null]> = [
      ['bio_has_link', null, 'bio', 'Take links out'],
      ['invalid_url', 'website_url', 'website', 'https://'],
      ['invalid_url', 'avatar_url', 'photo', 'photo could not be used'],
      ['whatsapp_not_allowed', null, 'whatsapp', 'Message us'],
      ['rate_limited', null, '', 'Wait a few minutes'],
    ];
    for (const [code, details, field, text] of cases) {
      rpcMock.mockResolvedValueOnce({ data: null, error: { message: code, details } });
      const e = await saveWizardDancer({ bio: 'x' }).then(() => null, (x: RawSaveError) => x);
      expect(e).not.toBeNull();
      const r = refusalFor(e!.rawMessage, e!.rawDetails);
      expect(r.field ?? '').toBe(field);
      expect(r.text).toContain(text);
    }
  });
  it('N1: stored public number + Hide it sends show_whatsapp_publicly false', () => {
    const pub = { ...cur, whatsapp: '+44 7700 900123', show_whatsapp_publicly: true };
    expect(publicUnconfirmed(pub, 'none')).toBe(true);
    expect(buildAboutDelta({ ...form, unpublish: true }, pub)).toEqual({ show_whatsapp_publicly: false });
  });
  it('N1: stored public number + different one + empty box sends false; typed number goes the normal path', () => {
    const pub = { ...cur, whatsapp: '+44 7700 900123', show_whatsapp_publicly: true };
    expect(buildAboutDelta({ ...form, unpublish: true, whatsapp: '' }, pub)).toEqual({ show_whatsapp_publicly: false });
    expect(buildAboutDelta({ ...form, unpublish: true, whatsapp: '+44 7700 900999', whatsappChoice: 'typed', showContact: true }, pub))
      .toEqual({ whatsapp: '+44 7700 900999' });
  });
  it('N1: stored private number unchanged: no save for Hide it or different one', () => {
    const priv = { ...cur, whatsapp: '+44 7700 900123' };
    expect(publicUnconfirmed(priv, 'none')).toBe(false);
    expect(buildAboutDelta({ ...form, unpublish: true }, priv)).toEqual({});
    expect(PUBLIC_NOW_LINE).toBe('This number is on your public page now.');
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
  it('confirmed number with unpublish leaves show_whatsapp_publicly unchanged', () => {
    const pub: FinishPerson = { ...cur, whatsapp: '+44 7700 900123', show_whatsapp_publicly: true };
    const d = buildAboutDelta({ ...form, whatsapp: '+44 7700 900123', whatsappChoice: 'confirmed', showContact: true, unpublish: true }, pub);
    expect(d).not.toHaveProperty('show_whatsapp_publicly');
  });
});
