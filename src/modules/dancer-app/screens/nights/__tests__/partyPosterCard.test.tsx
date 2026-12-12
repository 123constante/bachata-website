// @vitest-environment jsdom
/** Nights poster card W1: joinedLine, joined parsing, the four spec cases n1..n4 and the states. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PartyPosterCard from '../PartyPosterCard';
import type { PosterCityPick } from '../PartyPosterCard';
import { joinedLine, parsePartyWeek } from '../partyWeekApi';
import type { PartyDay } from '../partyWeekApi';

vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: null, error: null }) }));
afterEach(cleanup);

const RQ = '\u2019';
const DATES = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const mk = (over: Partial<PartyDay>[] = []): PartyDay[] =>
  DATES.map((date, i) => ({ date, state: 'none', cityId: null, cityName: null, chatId: null, closesAt: null, joined: null, chatExists: false, ...(over[i] ?? {}) }));

type Opts = { days?: PartyDay[]; sel?: number; more?: boolean; busy?: boolean; away?: string[]; cityPick?: PosterCityPick };
const draw = (o: Opts = {}) => {
  const days = o.days ?? mk();
  const day = days[o.sel ?? 0];
  const fn = { onJoin: vi.fn(), onLeave: vi.fn(), onToggleMore: vi.fn(), onPickDay: vi.fn() };
  render(
    <MemoryRouter initialEntries={['/app/nights']}>
      <Routes>
        <Route path="/app/nights" element={<div className="dancer-app" data-look="poster"><PartyPosterCard day={day} days={days} tonight={day.date === DATES[0]} more={!!o.more} busy={!!o.busy} away={o.away ?? []} cityPick={o.cityPick} {...fn} /></div>} />
        <Route path="/app/party-chat/:id" element={<p data-testid="chat-route">chat</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return fn;
};
const text = (sel: string) => (document.querySelector(`[data-testid="party-poster-card"] ${sel}`)?.textContent ?? null);
const buttons = () => Array.from(document.querySelectorAll('.acts button')).map((b) => b.textContent);

describe('joinedLine', () => {
  it.each([
    ['not in the night', false, 5, { sticker: { num: '7', label: 'to open' }, big: 'Plan it together. Opens at 7 dancers', count: null }],
    ['in, 3 joined (n3)', true, 3, { sticker: { num: '4', label: 'to go' }, big: '4 more dancers and it opens', count: '3 of 7 joined' }],
    ['in, 6 joined', true, 6, { sticker: { num: '1', label: 'to go' }, big: '1 more dancer and it opens', count: '6 of 7 joined' }],
    ['in, 2 joined: no small count', true, 2, { sticker: { num: '7', label: 'to open' }, big: `You${RQ}re in. Opens at 7 dancers`, count: null }],
    ['in, count unknown', true, null, { sticker: { num: '7', label: 'to open' }, big: `You${RQ}re in. Opens at 7 dancers`, count: null }],
  ])('%s', (_n, inNight, joined, want) => expect(joinedLine(inNight, joined)).toEqual(want));
});

describe('parsePartyWeek joined', () => {
  const reply = (joined: unknown) => ({ ok: true, today: DATES[0], days: DATES.map((date) => ({ date, state: 'in', ...(joined === 'ABSENT' ? {} : { joined }) })) });
  it.each([['ABSENT', null], [3, 3], [0, 0], [-1, null], ['4', null], [2.5, null]])('joined %s -> %s', (raw, want) => {
    expect(parsePartyWeek(reply(raw))?.days[0].joined).toBe(want);
  });
});

describe('spec cases n1..n4 (390x844 mockup text)', () => {
  const IN3: Partial<PartyDay>[] = [{ state: 'in', joined: 3 }];
  it.each([
    ['n1 not joined', { more: false }, null, 'Plan it together. Opens at 7 dancers', ['7', 'to open'], null, 'Only chat members see your name. Mute or report anytime.', ['Count me in', 'Other nights']],
    ['n2 not joined + other nights', { more: true }, 7, 'Plan it together. Opens at 7 dancers', ['7', 'to open'], null, 'Only chat members see your name. Mute or report anytime.', ['Count me in', 'Hide nights']],
    ['n3 joined', { more: false, days: mk(IN3) }, null, '4 more dancers and it opens', ['4', 'to go'], '3 of 7 joined', `We${RQ}ll email you when it opens in this app.`, ['Other nights', 'Leave Saturday']],
    ['n4 joined + other nights', { more: true, days: mk(IN3) }, 7, '4 more dancers and it opens', ['4', 'to go'], '3 of 7 joined', `We${RQ}ll email you when it opens in this app.`, ['Hide nights', 'Leave Saturday']],
  ] as const)('%s', (_n, o, nDays, big, sticker, count, note, acts) => {
    draw(o as Opts);
    expect(text('h4')).toBe(`Tonight${RQ}s group chat`);
    expect(text('.sticker b')).toBe(sticker[0]);
    expect(text('.sticker .mono')).toBe(sticker[1]);
    expect(text('.big')).toBe(big);
    expect(text('.big span')).toBe(big.startsWith('4') ? '4 more' : '7');
    expect(text('.yes')).toBe(count ? 'In' : null);
    expect(text('.crowd .mono')).toBe(count);
    expect(text('.msg.sm')).toBe(note);
    expect(buttons()).toEqual(acts);
    expect(document.querySelectorAll('.days .day').length).toBe(nDays ?? 0);
    if (nDays) {
      expect(Array.from(document.querySelectorAll('.days .day')).map((b) => b.textContent)).toEqual(['Sat12', 'Sun13', 'Mon14', 'Tue15', 'Wed16', 'Thu17', 'Fri18']);
      expect(document.querySelector('.days .day')?.className).toBe(count ? 'day sel in' : 'day sel');
    }
  });
});

describe('states', () => {
  it('another weekday: title, Join <Weekday> too and the away line', () => {
    const fn = draw({ days: mk([{ state: 'in' }, { state: 'in' }]), sel: 2, away: ['Saturday', 'Sunday'] });
    expect(text('h4')).toBe(`Monday${RQ}s group chat`);
    expect(text('.msg.sm')).toBe(`You${RQ}re in for Saturday and Sunday. Only chat members see your name. Mute or report anytime.`);
    fireEvent.click(screen.getByText('Join Monday too'));
    expect(fn.onJoin).toHaveBeenCalledTimes(1);
  });
  it('busy disables day buttons, join and leave', () => {
    draw({ more: true, busy: true });
    for (const b of Array.from(document.querySelectorAll('.days .day'))) expect((b as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('poster-join') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    draw({ days: mk([{ state: 'in', joined: 4 }]), busy: true });
    expect((screen.getByTestId('poster-leave') as HTMLButtonElement).disabled).toBe(true);
  });
  it('day pick, more toggle and leave call their handlers', () => {
    const fn = draw({ more: true, days: mk([{ state: 'in', joined: 3 }]) });
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[3]}`));
    expect(fn.onPickDay).toHaveBeenCalledWith(DATES[3]);
    fireEvent.click(screen.getByTestId('poster-more'));
    expect(fn.onToggleMore).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Leave Saturday'));
    expect(fn.onLeave).toHaveBeenCalledTimes(1);
  });
  it('chat open: Open the chat goes to the chat route; no Leave, no sticker, no count', () => {
    draw({ days: mk([{ state: 'open', chatId: 'chat-1', joined: 7, chatExists: true }]) });
    expect(screen.queryByTestId('poster-leave')).toBeNull();
    expect(screen.queryByTestId('poster-sticker')).toBeNull();
    expect(screen.queryByTestId('poster-count')).toBeNull();
    fireEvent.click(screen.getByText('Open the chat'));
    expect(screen.getByTestId('chat-route')).toBeTruthy();
  });
  it.each([[null], [0], [2]])('joined %s: no count shown, "You\u2019re in" line', (joined) => {
    draw({ days: mk([{ state: 'in', joined }]) });
    expect(screen.queryByTestId('poster-count')).toBeNull();
    expect(text('.big')).toBe(`You${RQ}re in. Opens at 7 dancers`);
    expect(text('.sticker b')).toBe('7');
  });
  it('closed night: closed line, no join or leave', () => {
    draw({ days: mk([{ state: 'closed' }]) });
    expect(text('.msg.sm')).toBe(`This night${RQ}s chat has closed for you.`);
    expect(buttons()).toEqual(['Other nights']);
  });
  it('cityPick replaces Count me in with the city list', () => {
    const onPick = vi.fn();
    draw({ cityPick: { cities: [{ id: 'c-lon', name: 'London' }, { id: 'c-man', name: 'Manchester' }], error: false, onPick, onRetry: vi.fn() } });
    expect(screen.queryByTestId('poster-join')).toBeNull();
    expect(screen.getAllByTestId('party-city-row').map((b) => b.textContent)).toEqual(['London', 'Manchester']);
    fireEvent.click(screen.getByText('Manchester'));
    expect(onPick).toHaveBeenCalledWith('c-man');
  });
  it('cityPick loading and error states', () => {
    const onRetry = vi.fn();
    draw({ cityPick: { cities: null, error: false, onPick: vi.fn(), onRetry } });
    expect((screen.getByTestId('party-join-loading') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    draw({ cityPick: { cities: null, error: true, onPick: vi.fn(), onRetry } });
    fireEvent.click(screen.getByTestId('party-cities-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('source has no raw U+2019 (entities only)', () => {
    const src = readFileSync(resolve(__dirname, '../PartyPosterCard.tsx'), 'utf8');
    expect(/\u2019/.test(src)).toBe(false);
  });
});
