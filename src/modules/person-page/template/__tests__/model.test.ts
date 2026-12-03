import { describe, expect, it } from 'vitest';
import { personTemplateModel, type PersonTemplateInput, type TemplateClass } from '../model';
import { tokens } from '../tokens';
import { PAGE_GROUNDS } from '@/components/layout/pageGrounds';

const TODAY = '2026-12-01';
const cls = (n: number, extra: Partial<TemplateClass> = {}): TemplateClass => ({
  event_id: `e${n}`, event_name: `Class ${n}`, event_start_time: `2026-12-${String(n + 2).padStart(2, '0')} 19:30:00+00`, event_location: 'Studio', ...extra,
});
const base = (over: Partial<PersonTemplateInput> = {}, row: Partial<PersonTemplateInput['row']> = {}): PersonTemplateInput => ({
  role: 'teacher', id: 'p1', roles: ['teacher'], teacherPagesOpen: true, team: null, classes: [], today: TODAY,
  row: { entity_id: 'p1', first_name: 'Ana', surname: 'Lopez', ...row }, ...over,
});

describe('personTemplateModel: real prod shapes (ARC Situations)', () => {
  it('Julian: empty teacher card, 4 tabs, no bio row, languages from codes + names', () => {
    const m = personTemplateModel(base({ roles: ['dancer', 'dj', 'teacher'], team: { id: 'org1' } }, { first_name: 'Julian', surname: null, languages: ['es', 'English'], bio: null }));
    expect(m.tabs.map((t) => t.label)).toEqual(['Teacher', 'DJ', 'Dancer', 'Team']);
    expect(m.tabs.find((t) => t.current)?.label).toBe('Teacher');
    expect(m.tabs[3].href).toBe('/organisers/org1');
    expect(m.roleCard).toMatchObject({ kind: 'teacher', headline: null, next: [], emptyNote: expect.any(String) });
    expect(m.about.bio).toBeNull();
    expect(m.about.languages).toBe('Spanish, English');
  });
  it('Anna: full card, IG = website hides Website, languages keep stored order and dedupe', () => {
    const m = personTemplateModel(base({ classes: [cls(1)] }, {
      years_teaching: 17, teaching_styles: ['Sensual', 'Dominican', 'Moderna', 'Urban', 'Traditional', 'Fusion'],
      languages: ['pl', 'English', 'es', 'en'], instagram: '@anna.g', website: 'https://www.instagram.com/anna.g/', nationality_code: 'pl', city: 'London',
    }));
    expect(m.roleCard).toMatchObject({ headline: '17 years teaching', emptyNote: null });
    expect(m.roleCard.kind === 'teacher' && m.roleCard.styles).toHaveLength(6);
    expect(m.about.languages).toBe('Polish, English, Spanish');
    expect(m.about.instagram?.label).toBe('@anna.g');
    expect(m.about.website).toBeNull();
    expect(m.about.from).toBe('Poland');
    expect(m.top).toMatchObject({ city: 'London', flag: 'PL' });
  });
  it('Kike & Nahir: no classes line, IG + website both shown, no Team tab', () => {
    const m = personTemplateModel(base({ roles: ['teacher', 'dancer'] }, { instagram: 'kikenahir', website: 'kikenahir.com', teaching_styles: ['Sensual'] }));
    expect(m.roleCard).toMatchObject({ next: [], noClassesNote: 'No classes coming up', emptyNote: null });
    expect(m.tabs.map((t) => t.key)).toEqual(['teacher', 'dancer']);
    expect(m.about.instagram?.href).toBe('https://instagram.com/kikenahir');
    expect(m.about.website?.href).toBe('https://kikenahir.com');
    expect(m.about.website?.rel).toContain('nofollow');
  });
  it('teacher-only person, teacher page OFF: no tabs', () => {
    expect(personTemplateModel(base({ teacherPagesOpen: false })).tabs).toEqual([]);
  });
  it('teacher page OFF hides the teacher tab but keeps the others', () => {
    const m = personTemplateModel(base({ role: 'dj', roles: ['teacher', 'dj', 'dancer'], teacherPagesOpen: false }));
    expect(m.tabs.map((t) => t.key)).toEqual(['dj', 'dancer']);
  });
  it('one role only = no tab row; one role + team = a row', () => {
    expect(personTemplateModel(base()).tabs).toEqual([]);
    expect(personTemplateModel(base({ team: { id: 'o' } })).tabs.map((t) => t.key)).toEqual(['teacher', 'team']);
  });
  it('no photo/city/flag: initials, null city, null flag', () => {
    const m = personTemplateModel(base({}, { city: '  ', nationality_code: null }));
    expect(m.top).toMatchObject({ initials: 'AL', city: null, flag: null });
    expect(m.about.from).toBeNull();
  });
  it('past and cancelled classes only: none listed, empty-classes line', () => {
    const m = personTemplateModel(base({ classes: [cls(1, { cancelled: true }), cls(2, { status: 'Cancelled' }), cls(3, { event_start_time: '2026-11-20 19:30:00+00' })] }, { teaching_styles: ['Sensual'] }));
    expect(m.roleCard).toMatchObject({ next: [], noClassesNote: 'No classes coming up' });
  });
  it('20+ upcoming classes: max 3, soonest first, London date label', () => {
    const many = Array.from({ length: 22 }, (_, i) => cls(21 - i, { event_start_time: `2026-12-${String(30 - i).padStart(2, '0')} 20:00:00+00` }));
    const card = personTemplateModel(base({ classes: many })).roleCard;
    if (card.kind !== 'teacher') throw new Error('teacher');
    expect(card.next).toHaveLength(3);
    expect(card.next[0]).toMatchObject({ date: 'Wednesday 9 December 2026', day: '9', month: 'DEC', time: '20:00' });
  });
  it('a class today still counts; yesterday does not', () => {
    const card = personTemplateModel(base({ classes: [cls(1, { event_start_time: '2026-12-01 10:00:00+00' }), cls(2, { event_start_time: '2026-11-30 10:00:00+00' })] })).roleCard;
    expect(card.kind === 'teacher' && card.next.map((c) => c.eventId)).toEqual(['e1']);
  });
  it('years: 0 and null never show', () => {
    for (const y of [0, null, -1]) expect(personTemplateModel(base({}, { years_teaching: y })).roleCard).toMatchObject({ headline: null });
    expect(personTemplateModel(base({}, { years_teaching: 1 })).roleCard).toMatchObject({ headline: '1 year teaching' });
  });
  it('About on the DJ and dancer tabs still comes from row.bio only', () => {
    expect(personTemplateModel(base({ role: 'dj', roles: ['dj', 'dancer'] }, { bio: ' Hi\nthere ' })).about.bio).toBe('Hi\nthere');
    expect(personTemplateModel(base({ role: 'dancer' }, { bio: ' Hi\nthere ' })).about.bio).toBe('Hi\nthere');
    // A DJ `bio` has no input of its own: an unknown key on the row is never read.
    expect(personTemplateModel(base({ role: 'dj' }, { dj_bio: 'Admin description' } as never)).about.bio).toBeNull();
  });
  it('Julian (Mr M) DJ tab: name, genre, 2 upcoming gigs; past and cancelled ignored', () => {
    const gig = (n: number, extra: Partial<TemplateClass> = {}) => ({ ...cls(n), event_name: null, ...extra });
    const m = personTemplateModel(base({
      role: 'dj', roles: ['dj', 'teacher'],
      classes: [gig(5), gig(1), gig(2, { cancelled: true }), gig(3, { event_start_time: '2026-11-20 19:00:00+00' })],
    }, { dj_name: 'DJ Mr M', genres: ['Sensual'] }));
    expect(m.roleCard).toMatchObject({ kind: 'dj', title: 'DJ', headline: '2 gigs coming up', djName: 'Mr M', genres: ['Sensual'], emptyNote: null, noEventsNote: 'No gigs coming up' });
    const next = m.roleCard.kind === 'dj' ? m.roleCard.next : [];
    expect(next.map((n) => n.eventId)).toEqual(['e1', 'e5']);
    expect(next[0].name).toBe('Gig');
  });
  it('DJ with no name, no genres, no gigs: one empty note', () => {
    const m = personTemplateModel(base({ role: 'dj' }, { dj_name: null, genres: [] }));
    expect(m.roleCard).toMatchObject({ kind: 'dj', headline: null, djName: null, genres: [], next: [], emptyNote: 'No DJ details or gigs added yet.' });
  });
  it('DJ with 20 gigs: 3 shown, soonest first, headline counts all', () => {
    const classes = Array.from({ length: 20 }, (_, i) => cls(20 - i));
    const m = personTemplateModel(base({ role: 'dj', classes }, { dj_name: 'X' }));
    expect(m.roleCard.kind === 'dj' && m.roleCard.next.map((n) => n.eventId)).toEqual(['e1', 'e2', 'e3']);
    expect(m.roleCard).toMatchObject({ headline: '20 gigs coming up' });
  });
  it.each([[0, null], [1, null], [2, '2 gigs coming up'], [20, '20 gigs coming up']])('DJ headline: %s upcoming gigs -> %s', (n, want) => {
    const classes = Array.from({ length: n as number }, (_, i) => cls(i + 1));
    expect(personTemplateModel(base({ role: 'dj', classes })).roleCard).toMatchObject({ headline: want });
  });
  const dancerRow = (dancer: PersonTemplateInput['dancer']) => personTemplateModel(base({ role: 'dancer', roles: ['dancer'], dancer })).roleCard;
  it('dancer full shape: years, role, deduped lists, partner block', () => {
    const c = dancerRow({
      yearsDancing: '6', danceRole: ' Follower ', styles: ['Sensual', 'Dominican', 'Moderna'], songs: ['A', ' B '],
      achievements: ['Won X', 'Won X', '  ', null],
      partner: { looking: true, role: 'Leader', levels: ['Intermediate', 'Advanced'], yearsMin: 2, yearsMax: 5, goals: ['Socials', 'Competitions'], note: ' Evenings  only ' },
    });
    expect(c).toEqual({
      kind: 'dancer', title: 'Dancer', headline: '6 years dancing',
      rows: [{ label: 'Dances as', value: 'Follower' }],
      styles: ['Sensual', 'Dominican', 'Moderna'], songs: ['A', 'B'], achievements: ['Won X'],
      partner: {
        title: 'Looking for a partner',
        lines: [
          { label: 'Role', value: 'Leader' }, { label: 'Level', value: 'Intermediate, Advanced' },
          { label: 'Partner experience', value: '2 to 5 years' }, { label: 'Goals', value: 'Socials, Competitions' },
        ],
        note: 'Evenings only',
      },
      emptyNote: null,
    });
  });
  it('dancer not looking for a partner: partner null even with fields filled', () => {
    expect(dancerRow({ styles: ['Sensual'], partner: { looking: false, role: 'Leader', yearsMin: 1 } })).toMatchObject({ partner: null, emptyNote: null });
  });
  it.each([
    [{ yearsMin: 2 }, '2+ years'],
    [{ yearsMax: 5 }, 'Up to 5 years'],
    [{ yearsMin: 5, yearsMax: 2 }, '2 to 5 years'],
    [{ yearsMin: 0 }, null],
    [{ yearsMin: -1, yearsMax: 1.5 }, null],
    [{ yearsMin: 0, yearsMax: 3 }, '0 to 3 years'],
    [{ yearsMin: 0, yearsMax: 0 }, null],
  ])('partner years %j -> %s', (years, want) => {
    const c = dancerRow({ partner: { looking: true, ...years } });
    const line = c.kind === 'dancer' ? c.partner?.lines.find((l) => l.label === 'Partner experience')?.value ?? null : 'wrong';
    expect(line).toBe(want);
  });
  it('empty dancer (null, or years "0"): one empty note', () => {
    for (const d of [null, undefined, { yearsDancing: '0' }]) {
      expect(dancerRow(d)).toMatchObject({ kind: 'dancer', headline: null, rows: [], partner: null, emptyNote: 'No dancing details added yet.' });
    }
  });
  it('no resolvable name: null name (noindex rule), "?" initials', () => {
    const m = personTemplateModel(base({}, { first_name: null, surname: null }));
    expect(m.top).toMatchObject({ name: null, initials: '?' });
  });
  it('never exposes email or phone', () => {
    const m = personTemplateModel(base({}, { email: 'a@b.c', phone: '1' } as never));
    expect(JSON.stringify(m)).not.toMatch(/a@b\.c/);
  });
});

describe('Instagram + website rule (W1), prod shapes', () => {
  const rows = (row: Partial<PersonTemplateInput['row']>) => personTemplateModel(base({}, row)).about;
  const cases: Array<[string, Partial<PersonTemplateInput['row']>, string | null, string | null]> = [
    ['Julian: website is the profile link, IG empty', { instagram: null, website: 'instagram.com/julianmrm' }, '@julianmrm', null],
    ['website IG link, IG empty, full url + query', { website: 'https://www.instagram.com/Anna.G/?hl=en' }, '@anna.g', null],
    ['same handle, different spelling: no Website row', { instagram: '@Galendaanna', website: 'https://instagram.com/galendaanna/' }, '@galendaanna', null],
    ['different handle: second link @handle', { instagram: 'one', website: 'https://instagram.com/two' }, '@one', '@two'],
    ['post link: no Website row, never a handle', { website: 'https://instagram.com/p/Cabc123/' }, null, null],
    ['reel link: no Website row, never a handle', { website: 'https://www.instagram.com/reel/Cabc123/' }, null, null],
    ['post link in the Instagram box is not a handle', { instagram: 'https://instagram.com/p/Cabc123/', website: null }, null, null],
    ['Anna Galenda: handle only', { instagram: 'galendaanna' }, '@galendaanna', null],
    ['m. link in the Instagram box is a handle', { instagram: 'https://m.instagram.com/Some.Name/' }, '@some.name', null],
    ['upper-case host in the website box', { website: 'HTTPS://WWW.INSTAGRAM.COM/name' }, '@name', null],
    ['website of bare instagram.com: no Instagram row and no Website row', { website: 'instagram.com' }, null, null],
    ['website of https://instagram.com/ (no name): no Instagram row and no Website row', { website: 'https://instagram.com/' }, null, null],
    ['Kike & Nahir: IG + own site both shown', { instagram: 'kikeynahir', website: 'kikeynahironline.com' }, '@kikeynahir', 'kikeynahironline.com'],
  ];
  it.each(cases)('%s', (_n, row, ig, web) => {
    const a = rows(row);
    expect(a.instagram?.label ?? null).toBe(ig);
    expect(a.website?.label ?? null).toBe(web);
  });
  it('the different-handle link drops ?igsh= and other queries from its href', () => {
    const w = rows({ instagram: 'one', website: 'https://instagram.com/two?igsh=abc' }).website;
    expect(w?.label).toBe('@two');
    expect(w?.href).toBe('https://instagram.com/two');
  });
  it('the different-handle link points at the website value', () => {
    expect(rows({ instagram: 'one', website: 'https://instagram.com/two' }).website?.href).toBe('https://instagram.com/two');
    expect(rows({ website: 'instagram.com/julianmrm' }).instagram?.href).toBe('https://instagram.com/julianmrm');
  });
});

describe('next classes sort', () => {
  it('a T / space mix sorts by the real time', () => {
    const card = personTemplateModel(base({ classes: [
      cls(1, { event_start_time: '2026-12-05 20:00:00+00' }),
      cls(2, { event_start_time: '2026-12-05T18:00:00+00:00' }),
      cls(3, { event_start_time: '2026-12-04T09:00:00+00:00' }),
    ] })).roleCard;
    expect(card.kind === 'teacher' && card.next.map((c) => c.eventId)).toEqual(['e3', 'e2', 'e1']);
  });
  it('equal start minutes sort by event id, whatever the input order', () => {
    const at = '2026-12-05 18:00:00+00';
    const card = personTemplateModel(base({ classes: [cls(2, { event_start_time: at }), cls(1, { event_start_time: at })] })).roleCard;
    expect(card.kind === 'teacher' && card.next.map((c) => c.eventId)).toEqual(['e1', 'e2']);
  });
});

describe('tokens', () => {
  it('holds the ARC values', () => {
    expect(tokens.accent).toBe('#FFA600');
    expect(tokens.ground).toBe('#0B1426');
    expect(tokens.accentText).toBe('#FFB84D');
    expect(tokens.cardHead.bg).toBe('#1A2846');
    expect(tokens.tap).toBe(44);
  });
  it('person page ground equals tokens.ground', () => {
    expect(PAGE_GROUNDS.person.base.toLowerCase()).toBe(tokens.ground.toLowerCase());
  });
  it('holds none of the old green/grey values', () => {
    const old = ['#0A6B57', '#084F41', '#D3F0E7', '#E1F3EE', '#0A4F41', '#EEF1F5',
      '#FFFFFF', '#D5DBE3', '#E5E9EE', '#111827', '#4B5563', '#374151', '#6B7280'];
    const hexes = JSON.stringify(tokens).toUpperCase();
    for (const h of old) expect(hexes).not.toContain(h);
  });
});

describe('personTemplateModel: role tab hrefs use the slug (ARC rule 3)', () => {
  const U = '11111111-2222-3333-4444-555555555555';
  const tabs = (over: Partial<PersonTemplateInput>) =>
    personTemplateModel(base({ id: U, roles: ['dancer', 'dj', 'teacher'], team: { id: 'org1' }, ...over })).tabs;
  it.each([
    ['slug given', 'julian-m', ['/teachers/julian-m', '/djs/julian-m', '/dancers/julian-m']],
    ['slug absent', undefined, [`/teachers/${U}`, `/djs/${U}`, `/dancers/${U}`]],
    ['slug null', null, [`/teachers/${U}`, `/djs/${U}`, `/dancers/${U}`]],
    ['slug blank', '  ', [`/teachers/${U}`, `/djs/${U}`, `/dancers/${U}`]],
  ])('%s', (_n, slug, hrefs) => {
    const t = tabs({ slug });
    expect(t.slice(0, 3).map((x) => x.href)).toEqual(hrefs);
    expect(t.map((x) => x.href).join()).not.toMatch(/undefined|null/);
    expect(t[3].href).toBe('/organisers/org1');
  });
  it('closed teacher pages: still no Teacher tab link', () => {
    expect(tabs({ slug: 'julian-m', teacherPagesOpen: false }).map((x) => x.key)).not.toContain('teacher');
  });
});
