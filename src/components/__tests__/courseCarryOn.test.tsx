// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { BLANK } from '@/modules/organiser/course/answers';
import { COURSE_DRAFT_KEY, saveDraft } from '@/modules/organiser/course/phoneDraft';
import { newDraft } from '@/modules/organiser/course/step';
import CourseCarryOn from '../CourseCarryOn';

const link = () => { cleanup(); render(<MemoryRouter><CourseCarryOn /></MemoryRouter>); return screen.queryByTestId('course-carry-on'); };
afterEach(() => { cleanup(); localStorage.clear(); });

it('shows only for a course somebody has started on this phone', () => {
  expect(link()).toBeNull();
  localStorage.setItem(COURSE_DRAFT_KEY, '{bad');
  expect(link()).toBeNull();
  saveDraft({ ...newDraft(), s: 'start', a: { ...BLANK, me: 'a@example.com' } });
  expect(link()).toBeNull();
  saveDraft({ ...newDraft(), s: 'name', a: { ...BLANK, name: 'Sunday Steps' } });
  expect(link()?.getAttribute('href')).toBe('/add-course');
});
