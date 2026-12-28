// @vitest-environment jsdom
/** The one first-name rule on the teacher name question (/teach/questions). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  loose: vi.fn(),
  rpc: vi.fn(),
  answers: {} as Record<string, unknown>,
  details: {} as Record<string, unknown>,
  teacher: vi.fn(),
  auth: 'ready',
  retry: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: h.auth, retryAuth: h.retry, signOut: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.loose }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/teacherProfileData', () => ({ TEACHER_NOT_FOUND: 'Teacher not found', fetchTeacherProfile: h.teacher }));

import TeachQuestionsPage from '@/modules/teacher-way-in/TeachQuestionsPage';
import { writeTeachDraft } from '@/modules/teacher-way-in/draft';
import { createFakeBackend, type FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/gateRpc';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

let fake: FakeDancerBackend;
const ok = (data: unknown) => ({ data, error: null });
const PID = 'b1000000-0000-4000-8000-000000000001';
const NEW = { display_name: null, first_name: null, surname: null, based_city_id: CITY_LONDON.id, avatar_url: null, dance_role: null, dance_started_year: null, looking_for_partner: false, buyer_roles: [] };
const person = (over: Partial<MyDancerEdit>) => { fake = createFakeBackend({ profile: makeProfile({ profile_id: PID, ...over }) }); setFakeBackend(fake); };
const draft = () => writeTeachDraft({ role: 'teaching', listed: false, profileId: null, claimId: null, name: 'Carlos Mendes', city: '' });
const open = () => {
  window.history.pushState(null, '', '/teach/questions');
  const router = createBrowserRouter([{ path: '/teach/questions', element: <TeachQuestionsPage /> }, { path: '*', element: <p>another page</p> }]);
  return render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
};
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { name });

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn() as never;
  h.user = { id: 'u1', email: 'a@b.co' };
  h.loose.mockReset().mockResolvedValue(ok([]));
  h.rpc.mockReset().mockResolvedValue(ok({ role: 'teacher', person_id: PID, details: {} }));
});
afterEach(() => { cleanup(); setFakeBackend(null); });

describe('the first-name rule on the name question', () => {
  const box = () => screen.getByLabelText(/name/i) as HTMLInputElement;
  it.each(['Al', 'Al Smith', 'J.R.', 'x'.repeat(41)])('%s is refused: nothing is sent and it stays in the box', async (typed) => {
    person(NEW); draft(); open();
    await heading('What\u2019s your name?');
    fireEvent.change(box(), { target: { value: typed } });
    tap('Continue');
    expect(await screen.findByText(/First name (needs at least 3 letters|can be 40 characters at most)\./)).toBeTruthy();
    expect(box().value).toBe(typed);
    expect(fake.writes).toBe(0);
  });
  it('a public name that starts with a short word goes through when the first name is already saved', async () => {
    person({ ...NEW, display_name: 'El Tigre', first_name: 'Carlos' }); draft(); open();
    await heading('What\u2019s your name?');
    fireEvent.change(box(), { target: { value: 'El Tigre de Madrid' } });
    tap('Continue');
    await heading('How long have you taught?');
    expect(fake.current()).toMatchObject({ first_name: 'Carlos', display_name: 'El Tigre de Madrid' });
  });
  it('an untouched good name that starts with a short word goes through and sends nothing', async () => {
    person({ ...NEW, first_name: 'Jo Ann', surname: 'Lee' }); draft(); open();
    await heading('What\u2019s your name?');
    tap('Continue');
    await heading('How long have you taught?');
    expect(fake.writes).toBe(0);
  });
  it('a stored short first name is saved over, a public name or not', async () => {
    person({ ...NEW, display_name: 'Al Smith', first_name: 'Al' }); draft(); open();
    await heading('What\u2019s your name?');
    tap('Continue');
    expect(await screen.findByText('First name needs at least 3 letters.')).toBeTruthy();
    fireEvent.change(box(), { target: { value: 'Alan Smith' } });
    tap('Continue');
    await heading('How long have you taught?');
    expect(fake.current()).toMatchObject({ first_name: 'Alan', surname: 'Smith', display_name: 'Alan Smith' });
  });
});
