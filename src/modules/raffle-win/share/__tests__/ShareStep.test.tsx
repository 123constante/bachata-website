// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ShareStep } from '../ShareStep';
import { PickScreen } from '../../pick/PickScreen';
import HomeRaffleWin from '@/modules/dancer-app/screens/home/homeRaffleWin';

// The winner's home card reads its wins here; the share word on it is the same word as on this step.
const home = vi.hoisted(() => ({ night: {} as object, golden: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'homeGoldenLook' ? home.golden : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/dancer-app/api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ data: { first_name: 'Maya' } }) }));
vi.mock('@/modules/dancer-app/screens/home/useMyRaffleWins', () => ({
  useMyRaffleWins: () => ({ kind: 'ready', data: [{ id: 'w', state: 'locked', qr_token: 'q', night: home.night }], retry: () => undefined }),
}));

const h = vi.hoisted(() => ({
  share: vi.fn(), download: vi.fn(), render: vi.fn(), pngNull: false,
}));
vi.mock('../../sharePoster', async (orig) => ({
  ...(await orig<typeof import('../../sharePoster')>()),
  renderPoster: (...a: unknown[]) => { h.render(...a); return Promise.resolve(); },
  canvasToPng: () => Promise.resolve(new Blob(['x'], { type: 'image/png' })),
  sharePosterFile: (...a: unknown[]) => h.share(...a),
  downloadPng: (...a: unknown[]) => h.download(...a),
}));

const night = {
  occurrenceId: 'o1', title: 'Sensual Thursdays', startLocal: '2026-11-26T20:30',
  venueName: 'Bar Luna, Shoreditch', posterUrl: null, publicEventId: 'e1',
};
const LINK = 'bachata.example/event/e1';
const setup = (onDone = vi.fn()) => {
  render(<ShareStep night={night} dancersInDraw={148} link={LINK} firstName="Maya" onDone={onDone} />);
  return onDone;
};
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('ShareStep on a course', () => {
  it('says class 1 of 8, no booking, and "free class" in the text and on the poster', async () => {
    render(<ShareStep night={{ ...night, isCourse: true, classNo: 1, classCount: 8 }} dancersInDraw={null} link={LINK} onDone={vi.fn()} />);
    expect(screen.getByText('Class confirmed')).toBeTruthy();
    expect(screen.getByTestId('share-class').textContent).toMatch(/^Class 1 of 8 \u00b7 Thu 26 Nov.*You do not need to book\. Show this at the door\.$/);
    expect(decodeURIComponent(screen.getByTestId('share-whatsapp').getAttribute('href')!)).toContain('I won a free class at Sensual Thursdays!');
    await waitFor(() => expect(h.render.mock.calls[0][1].won).toBe('won a free class'));
  });
  it('any other event: "free night", no class line', async () => {
    setup();
    expect(screen.queryByTestId('share-class')).toBeNull();
    expect(decodeURIComponent(screen.getByTestId('share-whatsapp').getAttribute('href')!)).toContain('I won a free night at Sensual Thursdays!');
    await waitFor(() => expect(screen.queryByText(/Drawing your poster/)).toBeNull());
  });
});

const COURSE = { isCourse: true, classNo: 1, classCount: 8 };
describe('the pick row of a course', () => {
  const row = (over: object) => {
    render(<PickScreen nights={[{ ...night, ...over }]} selection={null} banner={null} onSelect={vi.fn()} onLock={vi.fn()} />);
    return screen.queryByTestId('pick-course')?.textContent ?? null;
  };
  it('class 1 of 8', () => { expect(row(COURSE)).toBe('Course \u00b7 Class 1 of 8One free class. The rest of the course is not included.'); });
  it('number not known', () => { expect(row({ ...COURSE, classNo: null })).toBe('Course \u00b7 one free classOne free class. The rest of the course is not included.'); });
  it('any other event: nothing', () => { expect(row({})).toBeNull(); });
});

describe.each([['old card', false], ['golden card', true]])('the home card, %s', (_n, golden) => {
  const RAW = { title: 'Course A', start_local: '2099-01-06T19:30:00' };
  const show = (over: object) => { home.golden = golden; home.night = { ...RAW, ...over }; render(<MemoryRouter><HomeRaffleWin /></MemoryRouter>); };
  it('a course: class words, its number and date, no booking', () => {
    show({ is_course: true, class_no: 1, class_count: 8 });
    expect(screen.getByTestId('gt-heading').textContent).toMatch(/^Your free class is /);
    expect(screen.getByTestId('raffle-win-date').textContent).toContain('Class 1 of 8 \u00b7 Tuesday 6 Jan');
    expect(screen.getByTestId('raffle-win-card').textContent).toContain('You do not need to book. Show this at the door.');
  });
  it('any other event: night words, plain date', () => {
    show({});
    expect(screen.getByTestId('gt-heading').textContent).toMatch(/^Your free night is /);
    expect(screen.getByTestId('raffle-win-date').textContent).toMatch(/^\s*Tuesday 6 Jan/);
    expect(screen.getByTestId('raffle-win-card').textContent).not.toContain('book');
  });
});

describe('ShareStep keep-list', () => {
  it('copy: label, title, lead, aria', async () => {
    setup();
    expect(screen.getByText('Night confirmed')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'You won! Show your friends' })).toBeTruthy();
    expect(screen.getByText('Your friends can enter the next draw too.')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Share poster: won a free night at Sensual Thursdays' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Drawing your poster/)).toBeNull());
  });

  it('shows drawing state until rendered, buttons disabled meanwhile', async () => {
    setup();
    expect(screen.getByText('Drawing your poster…')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect((screen.getByRole('button', { name: 'Share' }) as HTMLButtonElement).disabled).toBe(false));
  });

  it('poster text: name, won, at, date, venue first part, pill, link', async () => {
    setup();
    await waitFor(() => expect(h.render).toHaveBeenCalled());
    const t = h.render.mock.calls[0][1];
    expect(t).toMatchObject({
      headline: 'Maya', won: 'won a free night', at: 'at', title: 'Sensual Thursdays',
      pill: '148 dancers in the draw', link: LINK, venueLine: 'Bar Luna, Shoreditch',
    });
    expect(t.dateLine.startsWith('Thu 26 Nov')).toBe(true);
  });

  it('Share: completed calls onDone; cancelled stays', async () => {
    const onDone = setup();
    const btn = () => screen.getByRole('button', { name: 'Share' });
    await waitFor(() => expect((btn() as HTMLButtonElement).disabled).toBe(false));
    h.share.mockResolvedValueOnce('cancelled');
    fireEvent.click(btn());
    await waitFor(() => expect(h.share).toHaveBeenCalledTimes(1));
    expect(h.share.mock.calls[0][1].title).toBe('Sensual Thursdays');
    expect(onDone).not.toHaveBeenCalled();
    h.share.mockResolvedValueOnce('shared');
    fireEvent.click(btn());
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('Save image downloads raffle-win-{slug}.png and stays', async () => {
    const onDone = setup();
    await waitFor(() => expect((screen.getByRole('button', { name: 'Save image' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Save image' }));
    await waitFor(() => expect(h.download).toHaveBeenCalled());
    expect(h.download.mock.calls[0][1]).toBe('raffle-win-sensual-thursdays.png');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('Show my QR calls onDone, even while drawing', () => {
    const onDone = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Show my QR' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
