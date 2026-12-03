// @vitest-environment jsdom
/**
 * Person template S1b: the views render the model and nothing else (ARC docs/person-page/ARC.md,
 * Situations), over the real prod shapes the S1a model test uses (Julian, Anna, Kike & Nahir), plus
 * the view-only rows: access, skeleton shape, About clamp, no hex outside tokens.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { personTemplateModel, type PersonTemplateInput, type TemplateClass } from '../model';
import { PersonTemplate, PersonTemplateSkeleton } from '../PersonTemplate';
import { DjCard } from '../DjCard';
import { TeacherCard, classesStateOf, type ClassesState } from '../TeacherCard';

const TODAY = '2026-12-01';
const cls = (n: number, extra: Partial<TemplateClass> = {}): TemplateClass => ({
  event_id: `e${n}`, event_name: `Class ${n}`, event_start_time: `2026-12-${String(n + 2).padStart(2, '0')} 19:30:00+00`, event_location: 'Studio', ...extra,
});
const base = (over: Partial<PersonTemplateInput> = {}, row: Partial<PersonTemplateInput['row']> = {}): PersonTemplateInput => ({
  role: 'teacher', id: 'p1', roles: ['teacher'], teacherPagesOpen: true, team: null, classes: [], today: TODAY,
  row: { entity_id: 'p1', first_name: 'Ana', surname: 'Lopez', ...row }, ...over,
});

function show(input: PersonTemplateInput, photo: string | null = null, tabsPending = false, classesState: ClassesState = 'loaded') {
  const model = personTemplateModel(input);
  const card = model.roleCard.kind === 'teacher' ? <TeacherCard card={model.roleCard} classesState={classesState} /> : null;
  return render(<MemoryRouter><PersonTemplate model={model} photo={photo} roleCard={card} tabsPending={tabsPending} /></MemoryRouter>);
}

afterEach(cleanup);

describe('PersonTemplate + TeacherCard on real shapes', () => {
  it('Julian: 4 tabs (Teacher current), empty note, no bio row, languages, TOP then tabs then card then About', () => {
    show(base({ roles: ['dancer', 'dj', 'teacher'], team: { id: 'org1' } }, { first_name: 'Julian', surname: null, languages: ['es', 'English'], bio: null }));
    const nav = screen.getByRole('navigation', { name: 'Roles' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['Teacher', 'DJ', 'Dancer', 'Team']);
    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links.slice(1).every((l) => !l.hasAttribute('aria-current'))).toBe(true);
    expect(links.every((l) => l.style.height === '44px')).toBe(true);
    expect(screen.getByTestId('pt-empty-note').textContent).toBe('Styles, levels and years teaching not filled in yet.');
    expect(screen.queryByTestId('pt-bio')).toBeNull();
    expect(screen.getByText('Spanish, English')).toBeTruthy();
    const [top, tabs, card, about] = ['pt-top', 'pt-tabs', 'pt-role-card', 'pt-about'].map((id) => screen.getByTestId(id));
    expect(top.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tabs.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('Anna: headline, 6 chips (no +N), 1 class, Website hidden, flag + city', () => {
    show(base({ classes: [cls(1)] }, {
      years_teaching: 17, teaching_styles: ['Sensual', 'Dominican', 'Moderna', 'Urban', 'Traditional', 'Fusion'],
      languages: ['pl', 'English', 'es', 'en'], instagram: '@anna.g', website: 'https://www.instagram.com/anna.g/', nationality_code: 'pl', city: 'London',
    }), 'https://cdn.example/anna.jpg');
    expect(screen.getByTestId('pt-headline').textContent).toBe('17 years teaching');
    expect(within(screen.getByTestId('pt-styles')).getAllByRole('listitem')).toHaveLength(6);
    expect(screen.queryByText(/^\+\d/)).toBeNull();
    expect(within(screen.getByTestId('pt-classes')).getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByText('Website')).toBeNull();
    expect(screen.getByText('@anna.g').closest('a')?.getAttribute('href')).toBe('https://instagram.com/anna.g');
    expect(screen.getByTestId('pt-flag').textContent).toBe('PL');
    expect(screen.getByTestId('pt-city').textContent).toBe('London');
    expect(screen.getByRole('img', { name: 'Ana Lopez' }).getAttribute('src')).toBe('https://cdn.example/anna.jpg');
  });

  it('Kike & Nahir: no classes line, both links, no Team tab', () => {
    show(base({ roles: ['teacher', 'dancer'] }, { instagram: 'kikenahir', website: 'kikenahir.com', teaching_styles: ['Sensual'] }));
    expect(screen.getByTestId('pt-no-classes').textContent).toBe('No classes coming up');
    expect(screen.getByText('Instagram')).toBeTruthy();
    expect(screen.getByText('Website')).toBeTruthy();
    expect(within(screen.getByRole('navigation')).queryByText('Team')).toBeNull();
  });

  it('one role, no photo/city/flag: no tab row, initials, line and chip hidden', () => {
    show(base());
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('img', { name: 'Ana Lopez' }).textContent).toBe('AL');
    expect(screen.queryByTestId('pt-city')).toBeNull();
    expect(screen.queryByTestId('pt-flag')).toBeNull();
  });

  it('20+ upcoming: max 3 listed; past and cancelled: none, empty-classes line', () => {
    show(base({ classes: Array.from({ length: 22 }, (_, i) => cls(i + 1)) }, { teaching_styles: ['Sensual'] }));
    expect(within(screen.getByTestId('pt-classes')).getAllByRole('link')).toHaveLength(3);
    cleanup();
    show(base({ classes: [cls(1, { cancelled: true }), { ...cls(2), event_start_time: '2026-11-20 19:30:00+00' }] }, { teaching_styles: ['Sensual'] }));
    expect(screen.queryByTestId('pt-classes')).toBeNull();
    expect(screen.getByTestId('pt-no-classes')).toBeTruthy();
  });

  it('roles still loading: the tab row room is held', () => {
    show(base(), null, true);
    expect(screen.getByTestId('pt-tabs-pending').style.height).toBe('44px');
  });

  it('long About: clamped to 6 lines with a 44 px More button', () => {
    show(base({}, { bio: 'Long text. '.repeat(200) }));
    const bio = screen.getByTestId('pt-bio');
    expect(bio.style.webkitLineClamp || bio.style.getPropertyValue('-webkit-line-clamp')).toBe('6');
  });
});

describe('S2b view fixes', () => {
  it('More/Less: renders on overflow, 44x44, toggles with aria-expanded', () => {
    const sh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    const ch = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 400 });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 100 });
    try {
      show(base({}, { bio: 'Long text. '.repeat(200) }));
      const btn = screen.getByRole('button', { name: 'More' });
      expect(btn.style.minHeight).toBe('44px');
      expect(btn.style.minWidth).toBe('44px');
      expect(btn.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(btn);
      const less = screen.getByRole('button', { name: 'Less' });
      expect(less.getAttribute('aria-expanded')).toBe('true');
    } finally {
      if (sh) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', sh); else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
      if (ch) Object.defineProperty(HTMLElement.prototype, 'clientHeight', ch); else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
    }
  });

  it('link rows: the whole row is the link, 44 px tall, label then value', () => {
    show(base({}, { instagram: 'kikenahir', website: 'kikenahir.com', teaching_styles: ['Sensual'] }));
    const rows = screen.getAllByTestId('pt-link-row');
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.tagName === 'A' && r.style.minHeight === '44px')).toBe(true);
    expect(rows[0].children[0].textContent).toBe('Instagram');
    // N2: opens a new tab safely, and the row holds no nested interactive element.
    expect(rows.every((r) => r.getAttribute('target') === '_blank' && (r.getAttribute('rel') ?? '').includes('noopener'))).toBe(true);
    expect(rows[0].querySelector('a,button')).toBeNull();
  });

  it('N3: styles but zero classes, loaded: "No classes coming up"', () => {
    show(base({ classes: [] }, { teaching_styles: ['Sensual'] }), null, false, 'loaded');
    expect(screen.getByTestId('pt-no-classes').textContent).toBe('No classes coming up');
  });

  it('N3: no details, loading: same one-row skeleton as with details (no one-line flash, no jump)', () => {
    show(base(), null, false, 'loading');
    const loading = screen.getByTestId('pt-classes-loading');
    expect(screen.getByText('Next classes')).toBeTruthy();
    expect(loading.style.minHeight).toBe('44px');
    expect(screen.queryByTestId('pt-empty-note')).toBeNull();
    cleanup();
    show(base({}, { teaching_styles: ['Sensual'] }), null, false, 'loading');
    expect(screen.getByTestId('pt-classes-loading').style.minHeight).toBe('44px');
  });

  it('class row: month over day tile (min 40x40) and a date line with the year', () => {
    show(base({ classes: [cls(1, { event_start_time: '2027-02-11 19:30:00+00' })] }, { teaching_styles: ['Sensual'] }), null, false, 'loaded');
    expect(screen.getByTestId('pt-class-month').textContent).toBe('FEB');
    const tile = screen.getByTestId('pt-class-month').parentElement as HTMLElement;
    expect(tile.textContent).toBe('FEB11');
    expect(tile.style.minWidth).toBe('40px');
    expect(tile.style.minHeight).toBe('40px');
    expect(screen.getByTestId('pt-classes').textContent).toContain('Thursday 11 February 2027');
  });

  it('flag off: the template stays behind flags.personTemplate (prod pages unchanged)', () => {
    const src = readFileSync(resolve(__dirname, '..', '..', '..', '..', 'pages', 'TeacherProfile.tsx'), 'utf8');
    expect(src).toMatch(/if \(flags\.personTemplate && !embedded/);
  });

  it('always-on underline on Instagram, Website and class names; none on Back or tabs', () => {
    show(base({ roles: ['teacher', 'dancer'], classes: [cls(1)] }, { instagram: 'kikenahir', website: 'kikenahir.com', teaching_styles: ['Sensual'] }));
    const values = screen.getAllByTestId('pt-link-value');
    expect(values).toHaveLength(2);
    for (const el of [...values, screen.getByTestId('pt-class-name')]) {
      expect(el.style.textDecoration).toBe('underline');
      expect(el.style.textUnderlineOffset).toBe('3px');
    }
    for (const el of [...screen.getAllByTestId('pt-link-row').map((r) => r.children[0]), ...within(screen.getByRole('navigation')).getAllByRole('link')]) {
      expect(el.getAttribute('style') ?? '').not.toMatch(/underline/);
    }
    // Back lives in the shell (needs GlobalLayout): assert on source that its Link carries no underline.
    const src = readFileSync(resolve(__dirname, '..', 'PersonTemplate.tsx'), 'utf8');
    const back = src.slice(src.indexOf('function BackRow'), src.indexOf('function Photo'));
    expect(back).not.toMatch(/underline|LINK_UNDERLINE/);
    const tabs = src.slice(src.indexOf('function Tabs'), src.indexOf('function AboutText'));
    expect(tabs).not.toMatch(/underline|LINK_UNDERLINE/);
  });

  it('classes loading: skeleton holds one row, no empty note, no "No classes"', () => {
    show(base({ roles: ['dancer', 'teacher'] }, { teaching_styles: ['Sensual'] }), null, false, 'loading');
    expect(screen.getByTestId('pt-classes-loading').style.minHeight).toBe('44px');
    expect(screen.queryByTestId('pt-no-classes')).toBeNull();
    expect(screen.queryByText('No classes coming up')).toBeNull();
    cleanup();
    show(base(), null, false, 'loading'); // Julian-like: nothing to say yet
    expect(screen.queryByTestId('pt-empty-note')).toBeNull();
    expect(screen.getByTestId('pt-classes-loading')).toBeTruthy();
  });

  it('classes error: muted line, no empty note, no "No classes coming up"', () => {
    show(base(), null, false, 'error');
    expect(screen.getByTestId('pt-classes-error').textContent).toBe('Classes could not load.');
    expect(screen.queryByTestId('pt-empty-note')).toBeNull();
    expect(screen.queryByTestId('pt-no-classes')).toBeNull();
  });

  it('classes loaded empty: the empty note / no-classes line still show', () => {
    show(base(), null, false, 'loaded');
    expect(screen.getByTestId('pt-empty-note').textContent).toBe('Styles, levels and years teaching not filled in yet.');
  });
});

describe('DjCard on real shapes', () => {
  const gig = (n: number, extra: Partial<TemplateClass> = {}) => cls(n, extra);
  const dj = (classes: TemplateClass[], row: Partial<PersonTemplateInput['row']> = {}, state: ClassesState = 'loaded') => {
    const m = personTemplateModel(base({ role: 'dj', roles: ['dj'], classes }, row));
    if (m.roleCard.kind !== 'dj') throw new Error('not dj');
    return render(<MemoryRouter><DjCard card={m.roleCard} eventsState={state} /></MemoryRouter>);
  };
  it('Julian (Mr M): headline, DJ name, 1 chip, 2 gig rows (past and cancelled dropped)', () => {
    dj([gig(1), gig(2), gig(9, { event_start_time: '2026-11-20 19:30:00+00' }), gig(3, { cancelled: true })], { dj_name: 'Mr M', genres: ['Bachata'] });
    expect(screen.getByTestId('pt-headline').textContent).toBe('2 gigs coming up');
    expect(screen.getByTestId('pt-dj-name').textContent).toBe('Mr M');
    expect(within(screen.getByTestId('pt-genres')).getAllByRole('listitem')).toHaveLength(1);
    expect(within(screen.getByTestId('pt-classes')).getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('Next gigs')).toBeTruthy();
  });
  it('1 upcoming gig: no headline, 1 row', () => {
    dj([gig(1)], { dj_name: 'X' });
    expect(screen.queryByTestId('pt-headline')).toBeNull();
    expect(within(screen.getByTestId('pt-classes')).getAllByRole('link')).toHaveLength(1);
  });
  it('nothing at all: loaded = empty note only; loading = one-line skeleton, no "Next gigs"', () => {
    dj([]);
    expect(screen.getByTestId('pt-empty-note').textContent).toBe('No DJ details or gigs added yet.');
    expect(screen.queryByText('Next gigs')).toBeNull();
    cleanup();
    dj([], {}, 'loading');
    expect(screen.getByTestId('pt-classes-loading')).toBeTruthy();
    expect(screen.queryByTestId('pt-empty-note')).toBeNull();
    expect(screen.queryByText('Next gigs')).toBeNull();
  });
  it('review nit: no DJ name, one genre, no gigs, loaded -> chips, no top border, "No gigs coming up" (via personTemplateModel role dj)', () => {
    const m = personTemplateModel({ role: 'dj', id: 'p1', roles: ['dj'], teacherPagesOpen: true, team: null, classes: [], today: TODAY, row: { entity_id: 'p1', genres: ['Bachata'] } });
    if (m.roleCard.kind !== 'dj') throw new Error('not dj');
    render(<MemoryRouter><DjCard card={m.roleCard} eventsState="loaded" /></MemoryRouter>);
    const chips = screen.getByTestId('pt-genres');
    expect(within(chips).getAllByRole('listitem')).toHaveLength(1);
    expect(chips.parentElement?.style.borderTop).toBe('');
    expect(screen.getByText('No gigs coming up')).toBeTruthy();
  });
  it('name only, no gigs: "No gigs coming up"', () => {
    dj([], { dj_name: 'Mr M' });
    expect(screen.getByText('No gigs coming up')).toBeTruthy();
    expect(screen.queryByTestId('pt-genres')).toBeNull();
  });
  it('20 gigs: 3 rows, soonest first', () => {
    dj(Array.from({ length: 20 }, (_, i) => gig(20 - i)), { dj_name: 'X' });
    expect(screen.getAllByTestId('pt-class-name').map((e) => e.textContent)).toEqual(['Class 1', 'Class 2', 'Class 3']);
    expect(screen.getByTestId('pt-headline').textContent).toBe('20 gigs coming up');
  });
  it('error: "Gigs could not load.", no empty note', () => {
    dj([], {}, 'error');
    expect(screen.queryByTestId('pt-empty-note')).toBeNull();
    expect(screen.getByTestId('pt-classes-error').textContent).toBe('Gigs could not load.');
  });
});

describe('skeleton and tokens', () => {
  it('skeleton has the page boxes in page order: photo, name, city, tabs, card, about', () => {
    render(<PersonTemplateSkeleton />);
    const ids = screen.getAllByTestId(/^pt-skeleton-/).map((el) => el.dataset.testid);
    expect(ids).toEqual(['pt-skeleton-photo', 'pt-skeleton-name', 'pt-skeleton-city', 'pt-skeleton-tabs', 'pt-skeleton-card', 'pt-skeleton-about']);
    expect(screen.getByTestId('pt-skeleton-photo').style.width).toBe('110px');
    expect(screen.getByTestId('pt-skeleton-tabs').style.height).toBe('44px');
  });
  it('no hex colour and no raw non-ASCII in the view files (tokens.ts is the only hex file)', () => {
    for (const f of ['PersonTemplate.tsx', 'TeacherCard.tsx', 'DjCard.tsx']) {
      const src = readFileSync(resolve(__dirname, '..', f), 'utf8');
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect([...src].filter((c) => c.charCodeAt(0) > 127), f).toEqual([]);
    }
  });
});

describe('classesStateOf', () => {
  it.each([
    [{ mounted: true, isLoading: false, isError: true, data: undefined }, 'error'],
    [{ mounted: true, isLoading: false, isError: true, data: [] }, 'loaded'],
    [{ mounted: true, isLoading: true, isError: false, data: undefined }, 'loading'],
    [{ mounted: false, isLoading: false, isError: false, data: [] }, 'loading'],
    [{ mounted: true, isLoading: false, isError: false, data: [] }, 'loaded'],
  ])('%j -> %s', (a, want) => {
    expect(classesStateOf(a)).toBe(want);
  });
});
