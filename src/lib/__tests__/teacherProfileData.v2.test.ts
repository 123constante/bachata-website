/** The public teacher reader: v2 when the switch is on and the database has it, else today's v1. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: true, rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get teacherDancer() { return h.on; } } }));

import { fetchTeacherProfile } from '../teacherProfileData';
import { lessonsOf, whatsappLine } from '@/modules/teacher-way-in/lessonsView';

const V1 = { entity_id: 't1', first_name: 'Carlos', surname: 'Mendes', email: 'c@example.com', instagram: 'carlos.m', city: 'London', offers_private: true, teaching_styles: ['Salsa'] };
const LESSONS = { kinds: ['Couple', 'Solo'], places: ['Your home'], lessons_area: 'Leeds', travel_miles: 5, from_price_gbp: 60, beginners_welcome: true, no_partner_needed: false, first_lesson_offer: 'free', first_lesson_text: 'We chat', teaches: 'Both' };
const V2 = { ...V1, lessons: LESSONS, whatsapp: '+44 7700 900123', ask_choice: 'whatsapp' };
const answer = (v2: unknown) => h.rpc.mockImplementation(async (fn: string) => (fn === 'get_public_teacher_detail_v2' ? v2 : { data: [V1], error: null }));
const names = () => h.rpc.mock.calls.map(([fn]) => fn);

beforeEach(() => { h.on = true; h.rpc.mockReset(); });

describe('which reader', () => {
  it('switch off = v1 alone, with no lessons and no WhatsApp', async () => {
    h.on = false; answer({ data: V2, error: null });
    const row = await fetchTeacherProfile('t1');
    expect(names()).toEqual(['get_public_teacher_detail_v1']);
    expect(row).not.toHaveProperty('whatsapp');
    expect(lessonsOf(row)).toBeNull();
    expect(whatsappLine(row)).toBeNull();
  });
  it('not in the database yet = v1, never an error', async () => {
    answer({ data: null, error: { message: 'Could not find the function public.get_public_teacher_detail_v2(p_profile_id) in the schema cache' } });
    expect(await fetchTeacherProfile('t1')).toMatchObject({ id: 't1', first_name: 'Carlos' });
    expect(names()).toEqual(['get_public_teacher_detail_v2', 'get_public_teacher_detail_v1']);
  });
  it('v2: the same page plus lessons and WhatsApp, and never an email', async () => {
    answer({ data: V2, error: null });
    const row = await fetchTeacherProfile('t1');
    expect(names()).toEqual(['get_public_teacher_detail_v2']);
    expect(row).toMatchObject({ id: 't1', city: { name: 'London' }, public_email: null, whatsapp: '+44 7700 900123' });
    expect(JSON.stringify(row)).not.toContain('example.com');
  });
  it('no public page = not found; a real error is thrown, not hidden behind v1', async () => {
    answer({ data: null, error: null });
    await expect(fetchTeacherProfile('t1')).rejects.toThrow('Teacher not found');
    answer({ data: null, error: { message: 'Failed to fetch' } });
    await expect(fetchTeacherProfile('t1')).rejects.toMatchObject({ message: 'Failed to fetch' });
    expect(names()).not.toContain('get_public_teacher_detail_v1');
  });
});

describe('the Private lessons box', () => {
  const row = { offers_private: true, lessons: LESSONS, whatsapp: '+44 7700 900123', ask_choice: 'whatsapp', instagram: 'carlos.m' };
  it('every saved answer in its drawn words, old words as they were typed', () => {
    expect(lessonsOf(row)).toMatchObject({ kinds: ['Couple', 'Solo'], area: 'Leeds', miles: 5, fromPounds: 60, facts: ['Complete beginners welcome'], firstLesson: 'Free', teaches: 'Both', firstPlan: 'We chat' });
    expect(lessonsOf(row)?.ask?.href).toContain('https://wa.me/447700900123');
    expect(lessonsOf({ ...row, ask_choice: 'instagram' })?.ask?.href).toBe('https://ig.me/m/carlos.m');
  });
  it.each<[string, object, object | null]>([
    ['no private lessons = no box', { offers_private: false }, null],
    ['no way chosen = no button', { ask_choice: null }, { ask: null }],
    ['a number that opens nothing = no button', { whatsapp: '07700' }, { ask: null }],
    ['online only = no area or miles', { lessons: { ...LESSONS, places: ['Online'] } }, { area: null, miles: null }],
    ['the old "couple" is not a role', { lessons: { ...LESSONS, teaches: 'couple' } }, { teaches: null }],
  ])('%s', (_, over, want) => {
    const got = lessonsOf({ ...row, ...over });
    if (want) expect(got).toMatchObject(want); else expect(got).toBeNull();
  });
  it('WhatsApp under Details: the number and a plain link', () => {
    expect(whatsappLine(row)).toEqual({ label: '+44 7700 900123', href: 'https://wa.me/447700900123' });
  });
});
