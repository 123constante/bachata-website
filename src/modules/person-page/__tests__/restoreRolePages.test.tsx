// @vitest-environment jsdom
// dancer-restore W4: Done when 6, 8, 10 on prod shapes (teacher read returns phone + whatsapp, bare style names, past rows, no photo).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
const m = vi.hoisted(() => ({ extras: vi.fn(), snap: { snapshot: null as unknown, answered: true }, rpc: {} as Record<string, () => { data: unknown; error: unknown }> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ myRolesQueryKey: () => ['my-roles'], fetchMyRoles: vi.fn() }));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchPublicExtras: m.extras }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => m.snap }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/person-page/useRoleSwitch', () => ({ useRoleSwitch: () => null }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'p1', slug: 'example-person', isLoading: false, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async (name: string) => (m.rpc[name] ? m.rpc[name]() : { data: null, error: null }) },
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const f = await orig<typeof import('@/lib/featureFlags')>();
  return { ...f, flags: { ...f.flags, dancerRestore: true, personTemplate: true, personWorlds: false, teacherDetail: true } };
});
import { flags } from '@/lib/featureFlags';
import TeacherProfile from '@/pages/TeacherProfile';
import DJProfile from '@/pages/DJProfile';

const teacher = {
  entity_id: 'p1', first_name: 'Example', surname: 'Teacher', photo_url: null, gallery_urls: null, city: 'London SE1 7PB', nationality: 'Spain',
  nationality_code: 'ES', years_teaching: 3, teaching_styles: ['Bachata', 'Moderna', 'Fusion'], languages: ['en', 'es'],
  achievements: [], faq: null, journey: null, offers_private: null, availability: null, private_lesson_types: null, private_lesson_locations: null,
  private_travel_distance: null, website: 'https://example.com/', instagram: '@example.teacher', facebook: 'https://facebook.com/ex',
  email: 'hidden@example.com', phone: '+44 7700 900999', whatsapp: '+44 7700 900888', bio: 'I teach beginners every week.',
};
const dj = {
  id: 'p1', display_name: 'Example DJ', dj_name: 'Example DJ', first_name: 'Example', surname: 'Person', photo_url: [], cover_url: null,
  bio: 'ADMIN DESCRIPTION', genres: ['Bachata', 'Salsa', 'Kizomba'], nationality: 'ES', nationality_code: 'ES', city_id: 'c1', city_name: 'London',
  city_slug: 'london', person_entity_id: null, instagram: '@example.dj', facebook: 'https://facebook.com/ex', website: null, soundcloud: null,
  mixcloud: null, pricing: null, faq: [], gallery_urls: null, languages: ['en'], achievements: null, upcoming_events: null,
};
const timeline = [
  { event_id: 'e1', event_name: 'Example Beginners Class', event_start_time: '2099-12-18T19:00:00', role: null, venue_name: 'Example Studio' },
  { event_id: 'e2', event_name: 'Example Improvers Class', event_start_time: '2099-12-23T20:15:00', role: null, venue_name: 'Example Studio' },
  { event_id: 'e3', event_name: 'Old Class', event_start_time: '2020-01-01T19:00:00', role: null, venue_name: 'Gone' },
];
const ok = (data: unknown) => () => ({ data, error: null });
const down = () => ({ data: null, error: { message: 'rpc down' } });
const extras = { bio: 'I play socials in London.', languages: ['en', 'es'], whatsapp: '+44 7700 900123' };
const open = (Page: () => JSX.Element, path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/:kind/:id" element={<Page />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const h2s = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const f = flags as { dancerRestore: boolean; personTemplate: boolean };
beforeEach(() => {
  f.dancerRestore = true; f.personTemplate = true;
  m.snap = { snapshot: { roles: ['dancer', 'teacher', 'dj'], organisers: [{ id: 'o1', slug: null, name: 'T' }] }, answered: true };
  m.extras.mockReset().mockResolvedValue(extras);
  m.rpc = { get_public_teacher_detail_v1: ok([teacher]), get_public_dj_v1: ok(dj), get_profile_event_timeline_v2: ok(timeline) };
});
afterEach(cleanup);
describe('Done when 6: teacher page', () => {
  it('same boxes + flag, About above Next classes, future classes only, Share, sign-up box, no phone / WhatsApp / email', async () => {
    open(TeacherProfile, '/teachers/example-person');
    await screen.findByText('Example Beginners Class');
    expect(h2s()).toEqual(['Teacher', 'Styles', 'About me', 'Next classes', 'Details']);
    expect(document.querySelector('[data-nationality-flag="ES"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Share/ })).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Create your profile' })).toBeTruthy();
    expect(screen.getByText('Example Beginners Class').closest('a')!.getAttribute('href')).toBe('/event/e1');
    expect(screen.queryByText('Old Class')).toBeNull();
    const val = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
    expect([screen.getByText('London').tagName, val('Years teaching'), val('Bachata'), val('Roots'), val('Instagram')]).toEqual(['P', '3', 'General, Moderna, Fusion', 'Spain', '@example.teacher']);
    const body = document.body.textContent ?? '';
    for (const hidden of ['900999', '900888', 'hidden@example.com', 'Facebook']) expect(body).not.toContain(hidden);
    expect(Array.from(screen.getByTestId('restore-tabs').children).map((c) => c.textContent)).toEqual(['Dancer', 'Teacher', 'DJ', 'Team']);
  });
  it.each([
    ['all bare', ['Moderna', 'Fusion', 'Sensual'], 'Bachata', 'Moderna, Fusion, Sensual'],
    ['mixed', ['Bachata Sensual', 'Salsa On1', 'Zouk'], 'Other dances', 'Zouk'],
    ['skills + junk', ['Musicality', 'Ladies styling', 'ghghg'], 'Skills', 'Musicality, Ladies styling'],
  ])('teacher Styles box, %s', async (_n, styles, label, want) => {
    m.rpc.get_public_teacher_detail_v1 = ok([{ ...teacher, teaching_styles: styles }]);
    open(TeacherProfile, '/teachers/example-person');
    await screen.findByText('Example Beginners Class');
    expect(screen.getByText(label, { selector: 'em' }).nextElementSibling?.textContent).toBe(want);
    expect(screen.queryByText('Other', { selector: 'em' })).toBeNull();
  });
  it('teacher with years but no styles: no Styles box', async () => {
    m.rpc.get_public_teacher_detail_v1 = ok([{ ...teacher, teaching_styles: [] }]);
    open(TeacherProfile, '/teachers/example-person');
    await screen.findByText('Example Beginners Class');
    expect(h2s()).toEqual(['Teacher', 'About me', 'Next classes', 'Details']);
  });
  it('teacher pages closed (teacherDetail off): the teacher page keeps its own tab, current', async () => {
    (flags as { teacherDetail: boolean }).teacherDetail = false;
    open(TeacherProfile, '/teachers/example-person');
    await screen.findByText('Example Beginners Class');
    expect(screen.getByText('Teacher', { selector: '[aria-current="page"]' })).toBeTruthy();
    (flags as { teacherDetail: boolean }).teacherDetail = true;
  });
  it('v2 answer: the Private lessons box with "Ask for price", the ask button, the WhatsApp row, and no email', async () => {
    (flags as { teacherDancer: boolean }).teacherDancer = true;
    const lessons = { kinds: ['Couple'], places: ['Online'], lessons_area: null, travel_miles: null, from_price_gbp: null, beginners_welcome: null, no_partner_needed: null, first_lesson_offer: null, first_lesson_text: null, teaches: null };
    const v2 = { ...teacher, offers_private: true, lessons, whatsapp: '+44 7700 900888', ask_choice: 'whatsapp' };
    m.rpc.get_public_teacher_detail_v2 = ok(v2);
    try {
      open(TeacherProfile, '/teachers/example-person');
      await screen.findByText('Example Beginners Class');
      expect(h2s()).toContain('Private lessons');
      expect(document.body.textContent).toContain('Ask for price');
      expect(screen.getByRole('link', { name: /Ask about lessons/ }).getAttribute('href')).toContain('https://wa.me/447700900888?text=');
      expect(screen.getByText('WhatsApp').nextElementSibling?.textContent).toBe('+44 7700 900888');
      expect(document.body.innerHTML).not.toContain('hidden@example.com');
      cleanup();
      m.rpc.get_public_teacher_detail_v2 = ok({ ...v2, whatsapp: null, ask_choice: null, lessons: { ...lessons, kinds: [], places: [] } });
      open(TeacherProfile, '/teachers/example-person');
      await screen.findByText('Example Beginners Class');
      expect(h2s()).not.toContain('Private lessons');
      expect(screen.queryByText('WhatsApp')).toBeNull();
    } finally {
      (flags as { teacherDancer: boolean }).teacherDancer = false;
    }
  });
  it('nothing filled in: one Teacher box line, no Next classes box', async () => {
    m.rpc.get_public_teacher_detail_v1 = ok([{ ...teacher, years_teaching: null, teaching_styles: [], bio: null, languages: [], website: null, instagram: null, nationality_code: null }]);
    m.rpc.get_profile_event_timeline_v2 = ok([]);
    open(TeacherProfile, '/teachers/example-person');
    expect(await screen.findByText('Styles, levels and years teaching not filled in yet.')).toBeTruthy();
    expect(h2s()).toEqual(['Teacher']);
  });
  it('not found: one box, no Share, no sign-up box; failed load: Try again re-reads', async () => {
    m.rpc.get_public_teacher_detail_v1 = ok([]);
    open(TeacherProfile, '/teachers/example-person');
    expect(await screen.findByText('We could not find this teacher')).toBeTruthy();
    expect([screen.queryByRole('button', { name: /Share/ }), screen.queryByTestId('join-box')]).toEqual([null, null]);
    cleanup();
    m.rpc.get_public_teacher_detail_v1 = down;
    open(TeacherProfile, '/teachers/example-person');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    m.rpc.get_public_teacher_detail_v1 = ok([teacher]);
    fireEvent.click(retry);
    expect(await screen.findByText('Example Beginners Class')).toBeTruthy();
  });
});
describe('Done when 6: DJ page', () => {
  it('DJ, About me, Next events, Details; never "gigs", no DJ name row; About = the dancer words, not the admin Description', async () => {
    open(DJProfile, '/djs/example-person');
    await screen.findByText('I play socials in London.');
    expect(h2s()).toEqual(['DJ', 'About me', 'Next events', 'Details']);
    expect(document.querySelector('[data-nationality-flag="ES"]')).toBeTruthy();
    expect(screen.getByText('Bachata, Salsa, Kizomba')).toBeTruthy();
    expect(screen.getByText('Events coming up').nextElementSibling!.textContent).toBe('2');
    const body = document.body.textContent ?? '';
    expect(/gig/i.test(body) || body.includes('DJ name') || body.includes('ADMIN DESCRIPTION') || body.includes('900123')).toBe(false);
    expect(await screen.findByRole('link', { name: 'Create your profile' })).toBeTruthy();
  });
  it('no events: count 0 + "No events coming up"; nothing filled in: one DJ box line', async () => {
    m.rpc.get_profile_event_timeline_v2 = ok([timeline[2]]);
    open(DJProfile, '/djs/example-person');
    expect(await screen.findByText('No events coming up')).toBeTruthy();
    expect(screen.getByText('Events coming up').nextElementSibling!.textContent).toBe('0');
    cleanup();
    m.rpc.get_public_dj_v1 = ok({ ...dj, genres: null });
    m.rpc.get_profile_event_timeline_v2 = ok([]);
    open(DJProfile, '/djs/example-person');
    expect(await screen.findByText('No DJ details or events added yet.')).toBeTruthy();
    expect(h2s()[0]).toBe('DJ');
  });
  it('unnamed event shows "Event", a named one keeps its name, no "gig" anywhere', async () => {
    m.rpc.get_profile_event_timeline_v2 = ok([
      { ...timeline[0], event_name: null },
      { ...timeline[1], event_name: 'Named Social' },
    ]);
    open(DJProfile, '/djs/example-person');
    expect(await screen.findByText('Named Social')).toBeTruthy();
    expect(screen.getByText('Event')).toBeTruthy();
    expect(/gig/i.test(document.body.textContent ?? '')).toBe(false);
  });
  it('not found box', async () => {
    m.rpc.get_public_dj_v1 = ok(null);
    open(DJProfile, '/djs/example-person');
    expect(await screen.findByText('We could not find this DJ')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
  });
});
describe('Done when 10: a failed side read never takes the page down', () => {
  it('teacher classes read fails: "Classes could not load.", the rest stays', async () => {
    m.rpc.get_profile_event_timeline_v2 = down;
    open(TeacherProfile, '/teachers/example-person');
    expect(await screen.findByText('Classes could not load.')).toBeTruthy();
    expect(h2s()).toEqual(['Teacher', 'Styles', 'About me', 'Next classes', 'Details']);
  });
  it('DJ events + extras reads fail, no snapshot: "Events could not load.", no About, no tabs, page up', async () => {
    m.rpc.get_profile_event_timeline_v2 = down;
    m.extras.mockRejectedValue(new Error('rpc down'));
    m.snap = { snapshot: null, answered: true };
    open(DJProfile, '/djs/example-person');
    expect(await screen.findByText('Events could not load.')).toBeTruthy();
    await waitFor(() => expect(m.extras).toHaveBeenCalled());
    expect(h2s()).toEqual(['DJ', 'Next events', 'Details']);
    expect(screen.queryByTestId('restore-tabs')).toBeNull();
    expect(screen.queryByText('Events coming up')).toBeNull();
  });
});
describe('Done when 8: switch off = exactly today', () => {
  it.each([[false, true], [true, false]])('dancerRestore=%s personTemplate=%s: no restored page', async (restore, template) => {
    f.dancerRestore = restore; f.personTemplate = template;
    open(TeacherProfile, '/teachers/example-person');
    if (template) expect(await screen.findByTestId('pt-role-card')).toBeTruthy();
    else await waitFor(() => expect(document.body.textContent).toContain('Example'));
    expect(screen.queryByTestId('restore-teacher-page')).toBeNull();
    cleanup();
    open(DJProfile, '/djs/example-person');
    if (template) expect(await screen.findByTestId('pt-dj-card')).toBeTruthy();
    else await waitFor(() => expect(document.body.textContent).toContain('Example DJ'));
    expect(screen.queryByTestId('restore-dj-page')).toBeNull();
  });
});
