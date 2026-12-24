// Drawing cases, made-up data only: the raffles page (screens 4 "raffles" and 9) and "I can't come" (screen 5).
import { useEffect, type ReactNode } from 'react';
import RaffleRedesignA from '@/components/raffles/RaffleRedesignA';
import type { RaffleBoard, RaffleNight } from '@/lib/raffleBoard';
import { shuffleForPageLoad } from '@/lib/shuffleOnce';
import { rafflePoolJoinedKey } from '@/lib/raffleSession';
import { CantCome, CantNotNow, PickAgainCard } from '@/modules/dancer-app/screens/home/raffleNightCards';
import { PARTY, qc, type Case } from './data';

const NIGHTS = [PARTY, 'Made-up Salsa Sundays', 'Made-up Kizomba Saturdays'];
const WALL = ['Ana M.', 'Ben', 'Cleo R.', 'Dee'];
const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
// The page shuffles the cards once per load: give the names out in that order, so card 1 is always the same party.
const ids = shuffleForPageLoad(['n-a', 'n-b', 'n-c'], (x) => x);
const nights: RaffleNight[] = ids.map((occurrenceId, i) => ({
  occurrenceId, publicEventId: `e-${i}`, title: NIGHTS[i], start: soon, venue: null, winnerFirstName: null, seatsLeft: 1, winnersCount: 1, winnerNames: [], winnerChips: [],
}));

function seed(o: { joined?: boolean; winners?: boolean }): void {
  const none = o.winners === false;
  const board: RaffleBoard = { poolCount: none ? 8 : 212, winnersThisMonth: 0, totalWinners: 0, winnersEver: none ? 0 : 37, entriesEver: none ? 8 : 212, nights };
  qc.setQueryData(['raffle-board'], board);
  const winners = none ? [] : WALL.map((firstName, i) => ({ winId: `w-${i}`, firstName, avatarUrl: null, profileSlug: null, nightTitle: NIGHTS[i % 3], nightDate: '2026-12-18', wonAt: null }));
  qc.setQueryData(['raffle-winners-wall'], { pages: [{ winners, next: null }], pageParams: [null] });
  try {
    if (o.joined) { localStorage.setItem(rafflePoolJoinedKey, '1'); sessionStorage.setItem(rafflePoolJoinedKey, '1'); }
    else { localStorage.removeItem(rafflePoolJoinedKey); sessionStorage.removeItem(rafflePoolJoinedKey); }
  } catch { /* storage blocked: the page shows "not entered" */ }
}

/** Taps a real control once it is on screen, so the case opens in its state. */
function Tap({ sel }: { sel: string }) {
  useEffect(() => {
    const t = setInterval(() => {
      const el = document.querySelector<HTMLButtonElement>(sel);
      if (el && !el.disabled) { el.click(); clearInterval(t); }
    }, 250);
    return () => clearInterval(t);
  }, [sel]);
  return null;
}

const raffles = (label: string, o: Parameters<typeof seed>[0] & { unreachable?: boolean; tap?: string }): Case => ({
  label, path: '/raffles',
  el: () => { seed(o); return <><RaffleRedesignA unreachable={o.unreachable} />{o.tap ? <Tap sel={o.tap} /> : null}</>; },
});

const NIGHT = 'Friday 8 January';
const no = () => {};
const cant = (label: string, el: () => ReactNode): Case => ({ label, path: '/dashboard/cant-come', el });
const pick = (why: 'cancelled' | 'gave-back') => <PickAgainCard why={why} night={NIGHT} chooseBy="Friday 5 February" hi="Hi Ana" onChoose={no} />;

export const CASES: Record<string, Case> = {
  '4-raffles': raffles('Raffles page: number not reached', { unreachable: true }),
  '9-open': raffles('Raffles page: not entered', {}),
  '9-next': raffles('Raffles page: next night', { tap: '[data-testid="raffles-carousel-next"]' }),
  '9-in': raffles('Raffles page: entered', { joined: true }),
  '9-nowinners': raffles('Raffles page: nobody has won yet', { winners: false }),
  '5-ask': cant('I can\u2019t come: the question', () => <CantCome night={NIGHT} title={PARTY} onYes={no} onKeep={no} />),
  '5-unsure': cant('I can\u2019t come: could not check', () => <CantCome night={NIGHT} title={PARTY} failed="unsure" onYes={no} onKeep={no} />),
  '5-failed': cant('I can\u2019t come: did not save', () => <CantCome night={NIGHT} title={PARTY} failed onYes={no} onKeep={no} />),
  '5-saved': cant('I can\u2019t come: saved, pick again', () => pick('gave-back')),
  '5-none': cant('I can\u2019t come: too late', () => <CantNotNow why="passed" onBack={no} />),
  '5-scanned': cant('I can\u2019t come: already checked in', () => <CantNotNow why="scanned" onBack={no} />),
  '5-used': cant('I can\u2019t come: already gave one back', () => <CantNotNow why="used" onBack={no} />),
  '5-cancelled': cant('Their event is cancelled (card on their home)', () => pick('cancelled')),
};
