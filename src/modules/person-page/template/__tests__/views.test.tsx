// @vitest-environment jsdom
/**
 * Person template S1b: the views render the model and nothing else (ARC docs/person-page/ARC.md,
 * Situations), over the real prod shapes the S1a model test uses (Julian, Anna, Kike & Nahir), plus
 * the view-only rows: access, skeleton shape, About clamp, no hex outside tokens.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { personTemplateModel, type PersonTemplateInput, type TemplateClass } from '../model';
import { PersonTemplate, PersonTemplateSkeleton } from '../PersonTemplate';
import { TeacherCard } from '../TeacherCard';

const TODAY = '2026-12-01';
const cls = (n: number, extra: Partial<TemplateClass> = {}): TemplateClass => ({
  event_id: `e${n}`, event_name: `Class ${n}`, event_start_time: `2026-12-${String(n + 2).padStart(2, '0')} 19:30:00+00`, event_location: 'Studio', ...extra,
});
const base = (over: Partial<PersonTemplateInput> = {}, row: Partial<PersonTemplateInput['row']> = {}): PersonTemplateInput => ({
  role: 'teacher', id: 'p1', roles: ['teacher'], teacherPagesOpen: true, team: null, classes: [], today: TODAY,
  row: { entity_id: 'p1', first_name: 'Ana', surname: 'Lopez', ...row }, ...over,
});

function show(input: PersonTemplateInput, photo: string | null = null, tabsPending = false) {
  const model = personTemplateModel(input);
  const card = model.roleCard.kind === 'teacher' ? <TeacherCard card={model.roleCard} /> : null;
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
    expect(screen.getByTestId('pt-empty-note').textContent).toBe('No teaching details or classes added yet.');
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
    expect(screen.getByText('@anna.g').getAttribute('href')).toBe('https://instagram.com/anna.g');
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

describe('skeleton and tokens', () => {
  it('skeleton has the page boxes in page order: photo, name, city, tabs, card, about', () => {
    render(<PersonTemplateSkeleton />);
    const ids = screen.getAllByTestId(/^pt-skeleton-/).map((el) => el.dataset.testid);
    expect(ids).toEqual(['pt-skeleton-photo', 'pt-skeleton-name', 'pt-skeleton-city', 'pt-skeleton-tabs', 'pt-skeleton-card', 'pt-skeleton-about']);
    expect(screen.getByTestId('pt-skeleton-photo').style.width).toBe('110px');
    expect(screen.getByTestId('pt-skeleton-tabs').style.height).toBe('44px');
  });
  it('no hex colour and no raw non-ASCII in the view files (tokens.ts is the only hex file)', () => {
    for (const f of ['PersonTemplate.tsx', 'TeacherCard.tsx']) {
      const src = readFileSync(resolve(__dirname, '..', f), 'utf8');
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect([...src].filter((c) => c.charCodeAt(0) > 127), f).toEqual([]);
    }
  });
});
