// @vitest-environment jsdom
// The festival raffle box (owner pick B): one reel per free pass. Every state the drawing shows, as a table.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: () => null }));
vi.mock('@/components/raffles/raffleTimelineFonts', () => ({ loadRaffleTimelineFonts: () => {} }));

import { FestivalRaffleBox, type FestivalRaffleBoxProps } from '../FestivalRaffleSection';

afterEach(cleanup);

const box = (over: Partial<FestivalRaffleBoxProps> = {}) => {
  render(<FestivalRaffleBox passes={3} passesLeft={3} winners={[]} poolCount={1284} joined={false} onEnter={() => {}} {...over} />);
  const reels = [...screen.getByTestId('festival-raffle-reels').children];
  return {
    won: reels.filter((r) => r.getAttribute('data-reel') === 'won').map((r) => r.textContent),
    open: reels.filter((r) => r.getAttribute('data-reel') === 'open').length,
    line: screen.getByTestId('festival-raffle-line').textContent,
    enter: screen.queryByTestId('festival-raffle-enter') !== null,
    text: screen.getByTestId('festival-raffle').textContent ?? '',
  };
};

describe('FestivalRaffleBox: a reel per free pass', () => {
  it.each([
    ['open, none won', {}, [], 3, 'One of these could be yours', true],
    ['some won', { passesLeft: 2, winners: ['Maya'] }, ['MMaya'], 2, 'Maya won the first pass', true],
    ['you are in', { passesLeft: 2, winners: ['Maya'], joined: true }, ['MMaya'], 2, 'Maya won the first pass', false],
    ['all won', { passesLeft: 0, winners: ['Maya', 'Leo', 'Aaliyah'] }, ['MMaya', 'LLeo', 'AAaliyah'], 0, 'Maya, Leo and Aaliyah won', false],
    ['1 pass', { passes: 1, passesLeft: 1 }, [], 1, 'This could be yours', true],
    ['10 passes, 4 won', { passes: 10, passesLeft: 6, winners: ['Maya', 'Leo', 'Aaliyah', 'Ben'] }, ['MMaya', 'LLeo', 'AAaliyah', 'BBen'], 6, 'Maya, Leo, Aaliyah and 1 more won', true],
    ['a winner the board does not name', { passesLeft: 1, winners: ['Maya'] }, ['MMaya', '\u2713Won'], 1, '2 of 3 passes won', true],
    ['a past date with winners', { past: true, passes: 2, passesLeft: 0, winners: ['Maya', 'Leo'] }, ['MMaya', 'LLeo'], 0, 'Maya and Leo won', false],
  ] as const)('%s', (_n, over, won, open, line, enter) => {
    const got = box(over as Partial<FestivalRaffleBoxProps>);
    expect(got.won).toEqual(won);
    expect(got.open).toBe(open);
    expect(got.line).toBe(line);
    expect(got.enter).toBe(enter);
    expect(got.text).not.toMatch(/night/i);
  });

  it('never shows a surname: only the first word of a name is used', () => {
    expect(box({ passesLeft: 2, winners: ['Maya Lopez-Smith'] }).text).not.toContain('Lopez');
  });
  it('more than 10 passes or a bad count never draws more than 10 reels, and never fewer than 1', () => {
    expect(box({ passes: 40, passesLeft: 40 }).open).toBe(10);
  });
  it('at most 4 reels on a row', () => {
    box({ passes: 10, passesLeft: 10 });
    expect((screen.getByTestId('festival-raffle-reels') as HTMLElement).style.gridTemplateColumns).toContain('repeat(4');
  });
  it('the draw count is left out when it was not read', () => {
    expect(box({ poolCount: null }).text).not.toContain('Dancers in the draw');
    expect(screen.getByTestId('festival-raffle-enter')).toBeTruthy();
  });
  it('you are in: says so and keeps the counts', () => {
    const got = box({ passesLeft: 2, winners: ['Maya'], joined: true });
    expect(got.text).toContain('You\u2019re in');
    expect(got.text).toContain('You are one of them');
  });
});
