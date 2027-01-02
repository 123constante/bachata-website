// @vitest-environment jsdom
// The one price reader, in every course price box, and a "book first" question nobody has answered.
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankCourse, firstMissing, missingFor, priceBad, readCoursePrice, type CourseMake } from '../../p3/new/course/courseMake';
import { courseFromWorkspace, coursePayload } from '../../p3/new/course/courseSave';
import { CoursePrice } from '../../p3/new/course/views/CoursePrice';
import { CourseName } from '../../p3/new/course/views/CourseName';
import { NextPrice } from '../../p3/new/course/nextrun/NextPrice';
import { CoursePricePage, priceOf, type CoursePriceValues } from '../../p3/v2/CoursePricePage';
import type { EventWorkspace } from '../../events/eventModel';
import { BLANK, type Answers } from '../answers';
import { readDraft } from '../phoneDraft';
import { SCREENS, WHY, gaps, type P } from '../screens';
import { isEmpty, nameCut, newDraft, step, type CourseDraft, type View } from '../step';

afterEach(cleanup);
const NOW = { today: '2027-01-02', minutes: 600 };
const full: CourseMake = { ...blankCourse(), name: 'Example course', venue: { id: 'v1', name: 'Hall', place: null, cityName: 'London' }, cover: 'https://example.com/a.jpg', pattern: 'week', first: '2027-03-16', count: 4, start: '19:30', end: '20:30', price: '80', pay: ['cash'] };
const at = (a: Partial<Answers> = {}, d: Partial<CourseDraft> = {}): View => ({ d: { ...newDraft(), s: 'check', hist: ['type'], ...d, a: { ...BLANK, ...a } }, sheet: '', one: '' });
const stored = (v: View) => readDraft(JSON.stringify(v.d))!;

describe('the price reader', () => {
  it.each([
    ['\u00a360', '60'], ['60 \u00a3', '60'], ['\u00a3 7.50', '7.50'], ['12,50', '12.50'], ['12,5', '12.5'], [' 60 ', '60'], ['999', '999'], ['0', '0'], ['999.00', '999.00'],
    ['1,000', '1,000'], ['1000', '1000'], ['999.01', '999.01'], ['1 50', '1 50'], ['-5', '-5'], ['12.345', '12.345'], ['80 pounds', '80 pounds'], ['\u20ac60', '\u20ac60'], ['', ''],
  ])('%s is %s', (typed, read) => expect(readCoursePrice(typed)).toBe(read));
});

// Every course price box: type, leave it, look.
const noop = () => undefined;
const common = { status: 'idle' as const, act: 'next' as const, refused: null, backIn: false, saved: null, onNext: noop, onLater: noop, onSignIn: noop, onBack: noop };
function Dash({ next }: { next?: boolean }) {
  const [c, setC] = useState<CourseMake>({ ...full, price: '', rule: 'drop_in' });
  const change = (p: Partial<CourseMake>) => setC((x) => ({ ...x, ...p }));
  const props = { ...common, course: c, onChange: change, tried: false } as never as Parameters<typeof CoursePrice>[0] & Parameters<typeof NextPrice>[0];
  return next ? <NextPrice {...props} oldPrice="" onNow={false} locked={false} /> : <CoursePrice {...props} missing={[]} onFix={noop} owner contact={false} />;
}
const was: CoursePriceValues = { course: '', oneClass: '', late: 'any', upTo: 2 };
const Edit = () => <CoursePricePage value={was} saved={was} classDates={['a', 'b', 'c']} nextClass={1} link={null} onDraft={noop} onSave={async () => ({ ok: true, error: null })} onLink={noop} onClose={noop} />;
function Public() {
  const [v, setV] = useState(at({}, { s: 'price' }));
  const p = { a: v.d.a, f: { signed: true, pages: 1 }, lists: { venues: [], people: [], pages: [], drafts: [], link: '' }, today: NOW.today, send: (a: string, x?: unknown) => setV((w) => step(w, a, x)) } as unknown as P;
  const Screen = SCREENS.price;
  return <Screen {...p} />;
}
describe.each<[string, () => JSX.Element, RegExp, RegExp]>([
  ['public form', () => <Public />, /amount$/, /from 1 to 999/],
  ['dashboard form', () => <Dash />, /^Whole course/, /Type a price up to 999/],
  ['next run', () => <Dash next />, /^Whole course/, /Type a price up to 999/],
  ['edit price', () => <Edit />, /^Whole course/, /Type a price from 0 to 999/],
])('%s', (_n, ui, label, refused) => {
  const leave = (value: string) => { const box = screen.getByLabelText(label) as HTMLInputElement; fireEvent.change(box, { target: { value } }); fireEvent.blur(box); return (screen.getByLabelText(label) as HTMLInputElement).value; };
  it.each([['\u00a360', '60'], ['60 \u00a3', '60'], ['12,50', '12.50']])('%s reads as %s', (typed, read) => {
    render(ui(), { wrapper: MemoryRouter });
    expect(leave(typed)).toBe(read);
    expect(screen.queryByText(refused)).toBeNull();
  });
  it.each(['1,000', '1000', 'abc'])('%s stays in the box, with words, before any save', (typed) => {
    render(ui(), { wrapper: MemoryRouter });
    expect(leave(typed)).toBe(typed);
    expect(screen.getByText(refused)).toBeTruthy();
  });
});
it('a price kept half typed is a price everywhere', () => {
  expect(priceBad('\u00a360')).toBe(false);
  expect(priceOf('12,50')).toBe(12.5);
  expect(WHY.price({ ...BLANK, amt: '\u00a360', one: true, amt1: '12,50' })).toBe('');
  expect(coursePayload({ ...full, price: '\u00a360', onePrice: '12,50' }, 'o', NOW, { seriesId: '00000000-0000-4000-8000-000000000000', cityId: null }).default_passes).toMatchObject([{ price: 12.5 }, { price: 60 }]);
});

describe('book first is not picked for anybody', () => {
  const FULL: Partial<Answers> = { name: 'Typed name', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2099-01-13', venue: 'Hall', venueId: 'v1', amt: '60', pay: ['Cash'], photo: true };
  it('both forms start blank', () => { expect(BLANK.book).toBe(''); expect(blankCourse().rule).toBe(''); });
  it('public: Next with only this left opens the question on the check page, from any screen', () => {
    expect(gaps(at(FULL).d.a)).toEqual([]);
    expect(step(at(FULL), 'publish')).toMatchObject({ sheet: 'book', d: { s: 'check' } });
    expect(step(at(FULL, { s: 'pic' }), 'publish')).toMatchObject({ sheet: 'book', d: { s: 'check' } });
  });
  it.each(['Yes, book first', 'No, just turn up'])('public: a tap on "%s" closes the box, and it is there after a reload', (book) => {
    const v = step({ ...at(), sheet: 'book' }, 'set:book', book);
    expect(v.sheet).toBe('');
    expect(stored(v).a.book).toBe(book);
    expect(isEmpty(stored(v))).toBe(false);
  });
  it('public: a kept draft keeps its choice; an untouched one from before counts as not started', () => {
    expect(stored(at({ name: 'Mine', book: 'Yes, book first' })).a.book).toBe('Yes, book first');
    expect(isEmpty(at({ book: 'Yes, book first' }).d)).toBe(true);
    expect(isEmpty(at({ name: 'Mine', book: 'Yes, book first' }).d)).toBe(false);
  });
  it('dashboard: missing until picked, and it leads to the box', () => {
    expect(missingFor(full, NOW)).toEqual([{ words: 'Pick if dancers book first', step: 'price', field: 'cm-rule' }]);
    expect(firstMissing(full, NOW)).toBe('price');
    render(<Dash />, { wrapper: MemoryRouter });
    expect(screen.getByRole('group', { name: 'Do dancers need to book first?' }).id).toBe('cm-rule');
  });
  it.each([[null, ''], ['sign_up_first', 'sign_up_first'], ['drop_in', 'drop_in']] as const)('dashboard: stored %s opens as "%s" and is saved back the same', (signup_rule, rule) => {
    const c = courseFromWorkspace({ series: { name: 'A', passes: [], signup_rule }, dates: [], program: [] } as unknown as EventWorkspace, null);
    expect(c.rule).toBe(rule);
    expect(coursePayload({ ...full, rule: c.rule }, 'o', NOW, { seriesId: '00000000-0000-4000-8000-000000000000', cityId: null }).signup_rule).toBe(signup_rule);
  });
});

describe('a name longer than its box', () => {
  const found = (name: string) => step(at({}, { s: 'read', from: 'flyer' }), 'found', { fill: { name }, oldDates: false });
  it.each([[80, false], [81, true], [119, true]])('a flyer name of %i letters: said = %s, after a reload too', (n, cut) => {
    const v = found('x'.repeat(n));
    expect(v.d.a.name).toHaveLength(80);
    expect(nameCut(stored(v))).toBe(cut);
    expect(nameCut(step(v, 'set:name', 'Mine').d)).toBe(false);
    expect(step(v, 'redo').d.a.name).toBe(''); // still the flyer's: taken back with the rest
  });
  it('the dashboard name box says so at 120', () => {
    render(<CourseName {...({ ...common, value: { ...full, name: 'x'.repeat(120) }, onChange: vi.fn(), tried: false, badPicture: null, onPicture: noop } as unknown as Parameters<typeof CourseName>[0])} />, { wrapper: MemoryRouter });
    expect(screen.getByText('That is the most: 120 letters.')).toBeTruthy();
  });
});
