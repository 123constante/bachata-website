// MOCKUP ONLY: the event page raffle box, the entry screen and the festival box, with made-up data. Nothing is saved.
import { useState, type ReactNode } from 'react';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { clearRafflePoolJoined, markRafflePoolJoined } from '@/lib/raffleSession';
import { RaffleBlock } from '@/modules/event-page/bento/blocks/RaffleBlock';
import { RaffleEntryDialog, type RafflePreview } from '@/modules/event-page/bento/modals/RaffleEntryDialog';
import { FestivalRaffleSection } from '@/modules/event-page/sections/FestivalRaffleSection';
import '@/components/raffles/raffleTimeline.css';
import { face, PARTY, qc, type Case } from './data';

const EVENT = 'drawing-event';
const FEST = 'drawing-festival';
const EVENT_PATH = '/event/drawing';
const FEST_PATH = '/festival/drawing';
const NUMBER = '+447123456789';

// A date that is always coming up, whenever the drawing is opened. It is not shown on the box.
const soon = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 19);
const night = (over: Record<string, unknown> = {}) => ({
  occurrence_id: 'occ-1', public_event_id: EVENT, title: PARTY, start_local: soon(14), venue_name: 'Made-up Hall',
  winner_first_name: null, winners_count: 3, seats_left: 3, winners: [], ...over,
});
// 90 days away, written in full; the year shows when it is not this year.
const farDate = () => {
  const d = new Date(soon(90));
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).format(d).replace(',', '');
};
const PAST = 'Friday 18 December';
const FEST_PAST = 'Saturday 7 to Sunday 8 March 2026';
const names = (...n: string[]) => n.map((first_name) => ({ first_name, avatar_url: face(first_name) }));
const BOARDS = {
  open: [night()],
  won: [night({ winner_first_name: 'Ana', seats_left: 0, winners: names('Ana', 'Ben', 'Cleo') })],
  elsewhere: [night({ public_event_id: 'another-event' })],
  far: [night({ start_local: soon(90) })],
  empty: [] as object[],
};
const STRIP = ['Ana', 'Ben', 'Cleo'].map((firstName, i) => ({ winId: `w${i}`, firstName, avatarUrl: face(firstName), profileSlug: null, nightTitle: PARTY, nightDate: '2026-12-18', wonAt: null }));

/** The page around the box: stand-ins for the parts of the page this job does not touch. */
function Page({ fest = false, date, children }: { fest?: boolean; date?: string; children?: ReactNode }) {
  return (
    <div className="rtl-d" style={{ minHeight: 0 }} data-testid="drawing-page">
      <div className="in">
        <p className="evt">{date ?? (fest ? 'Saturday 6 to Sunday 7 March' : 'Friday 8 January')}</p>
        <p className="evn">{fest ? 'Made-up Bachata Festival' : PARTY}</p>
        <div className="ph">The top of the {fest ? 'festival' : 'event'} page, as it is today</div>
      </div>
      {children}
      <div className="in" style={{ paddingTop: 0 }}><div className="ph">The other parts of the page, as they are today</div></div>
    </div>
  );
}

function Box({ board, joined = false, winners = true, unreachable = false, date, past }: { board: keyof typeof BOARDS | null; joined?: boolean; winners?: boolean; unreachable?: boolean; date?: string; past?: string[] }) {
  if (joined) markRafflePoolJoined(); else clearRafflePoolJoined();
  // No board at all = the raffle could not be read: the made-up server address never answers.
  if (board) qc.setQueryData(['raffle-board'], parseRaffleBoard({ pool_count: 212, winners_this_month: 4, total_winners: 37, nights: BOARDS[board] }));
  qc.setQueryData(['raffle-winners-strip'], winners ? STRIP : []);
  return <Page date={date}><RaffleBlock eventId={EVENT} unreachable={unreachable} pastWinners={past?.map((n) => ({ firstName: n, avatarUrl: face(n) }))} /></Page>;
}

/** The real entry screen, opened in one of its real states. Cancel, Done and Got it go back to the event page. */
function Entry({ preview, unreachable = false }: { preview?: RafflePreview; unreachable?: boolean }) {
  const [open, setOpen] = useState(true);
  clearRafflePoolJoined();
  qc.setQueryData(['raffle-board'], parseRaffleBoard({ pool_count: 212, winners_this_month: 4, total_winners: 37, nights: BOARDS.open }));
  qc.setQueryData(['raffle-winners-strip'], STRIP);
  return (
    <>
      <Page><RaffleBlock eventId={EVENT} unreachable={unreachable} /></Page>
      <RaffleEntryDialog open={open} onOpenChange={setOpen} consentVersion={null} onSubmitted={() => {}} redesign nightName="Friday 8 January" unreachable={unreachable} preview={preview} />
    </>
  );
}

type FestOver = { passes?: number; won?: (string | null)[]; joined?: boolean; sw?: boolean | null; board?: boolean; far?: boolean; past?: string[] };
/** The real festival box. Its two reads are answered with made-up data: the on/off switch and the public raffle board. */
function Festival({ passes = 3, won = [], joined = false, sw = true, board = true, far = false, past }: FestOver) {
  if (joined) markRafflePoolJoined(); else clearRafflePoolJoined();
  // sw null = the switch read fails; board false = the board was never read (the made-up server address never answers).
  if (sw !== null) qc.setQueryData(['raffle-switch', FEST, null], sw);
  // The board only names a winner who has a real first name and a photo: null here is a pass won by someone it does not name.
  const shown = won.filter((n): n is string => n !== null);
  if (board) qc.setQueryData(['raffle-board'], parseRaffleBoard({ pool_count: 1284 + (joined ? 1 : 0), winners_this_month: 4, total_winners: 37, nights: [night({
    public_event_id: FEST, title: 'Made-up Bachata Festival', ...(far && { start_local: soon(90) }), winners_count: passes, seats_left: passes - won.length, winner_first_name: shown[0] ?? null, winners: names(...shown),
  })] }));
  return <Page fest date={past ? FEST_PAST : far ? farDate() : undefined}><FestivalRaffleSection eventId={FEST} pastWinners={past?.map((n) => ({ firstName: n, avatarUrl: face(n) }))} /></Page>;
}
const TEN = ['Maya', 'Leo', 'Aaliyah', 'Ben', 'Cleo', 'Dee', 'Eli', 'Fay', 'Gus', 'Hana'];

const ev = (label: string, el: () => ReactNode): Case => ({ label, path: EVENT_PATH, el });
const fe = (label: string, el: () => ReactNode): Case => ({ label, path: FEST_PATH, el });
const form = (label: string, preview?: RafflePreview): Case => ev(label, () => <Entry preview={preview} />);

export const CASES: Record<string, Case> = {
  '4-box': ev('Dancer. Event page: raffle on', () => <Box board="open" />),
  '4-past-date-winner': ev('Dancer. A past date of a running event: that date\u2019s winner, never the next raffle', () => <Box board="open" date={PAST} past={['Ana']} />),
  '4-past-date-nowinner': ev('Dancer. A past date with no winner: no box', () => <Box board="open" date={PAST} past={[]} />),
  '4-far-date': ev('Dancer. Event page: the raffle is 90 days away', () => <Box board="far" date={farDate()} />),
  '4-nobox': ev('Dancer. Event page: no raffle, so nothing about it is shown (also: switched off, or could not be read)', () => <Box board="elsewhere" />),
  '4-fest': fe('Dancer. Festival page', () => <Festival />),
  '4-form': form('Dancer. Enter: a full screen for typing'),
  '4-wafail': form('Dancer. Number not on WhatsApp: the number stays typed in', { state: 'wafail', phone: NUMBER }),
  '4-sending': form('Dancer. Sending, just after they tap Enter', { state: 'sending', phone: NUMBER }),
  '4-done': form('Dancer. They are in', { state: 'done', phone: NUMBER }),
  '4-bad': ev('Dancer. Next visit: WhatsApp could not reach their number', () => <Box board="open" unreachable />),
  '4-badform': ev('Dancer. Try another number', () => <Entry unreachable />),
  '7-in': ev('Dancer. Event page box: already entered', () => <Box board="open" joined />),
  '7-empty': ev('Dancer. Event page box: no raffle open anywhere', () => <Box board="empty" winners={false} />),
  '7-elsewhere': ev('Dancer. Raffle only at other events: nothing is shown (owner decision; the look file drew a box here)', () => <Box board="elsewhere" />),
  '7-won': ev('Dancer. Event page box: this event has its winners', () => <Box board="won" winners={false} />),
  '8-already': form('Dancer. Entry screen: that number was already in', { state: 'already', phone: NUMBER }),
  '8-won': form('Dancer. Entry screen: that number has already won', { state: 'won', phone: NUMBER }),
  '8-wifi': form('Dancer. Entry screen: too many on this wifi', { reason: 'rate_limited', phone: NUMBER }),
  '8-number': form('Dancer. Entry screen: too many tries', { reason: 'rate_limited_number', phone: NUMBER }),
  '8-badphone': form('Dancer. Entry screen: not a UK number', { state: 'badphone', phone: '+44712345' }),
  '8-nophone': form('Dancer. Entry screen: no number typed', { state: 'nophone' }),
  '8-offline': form('Dancer. Entry screen: no internet', { reason: 'offline', phone: NUMBER }),
  '8-failed': form('Dancer. Entry screen: did not send', { reason: 'unknown', phone: NUMBER }),
  '8-entering': form('Dancer. Entry screen: entering, the button waits', { state: 'entering', phone: NUMBER }),
  '8-slow': form('Dancer. Entry screen: they are in, WhatsApp is slow', { state: 'slow', phone: NUMBER }),
  '10-enter': fe('Dancer. Festival box: open, no pass won yet', () => <Festival />),
  '10-some': fe('Dancer. Festival box: one pass won, two still to win', () => <Festival won={['Maya']} />),
  '10-in': fe('Dancer. Festival box: you are in', () => <Festival won={['Maya']} joined />),
  '10-winner': fe('Dancer. Festival box: every pass has a winner', () => <Festival won={['Maya', 'Leo', 'Aaliyah']} />),
  '10-one': fe('Dancer. Festival box: 1 pass', () => <Festival passes={1} />),
  '10-onewon': fe('Dancer. Festival box: 1 pass, won', () => <Festival passes={1} won={['Maya']} />),
  '10-ten': fe('Dancer. Festival box: 10 passes, 4 won (4 reels a row)', () => <Festival passes={10} won={TEN.slice(0, 4)} />),
  '10-tenwon': fe('Dancer. Festival box: 10 passes, all won', () => <Festival passes={10} won={TEN} />),
  '10-long': fe('Dancer. Festival box: very long first names', () => <Festival won={['Wolfeschlegelsteinhausen', 'Maximiliana-Alexandrina']} />),
  '10-noname': fe('Dancer. Festival box: a winner the page cannot name (no photo or no real first name)', () => <Festival won={['Maya', null]} />),
  '10-past-date-winner': fe('Dancer. Festival box: a past date of a running festival shows its winners', () => <Festival past={['Maya', 'Leo']} />),
  '10-far-date': fe('Dancer. Festival box: the festival is 90 days away', () => <Festival far />),
  '10-off': fe('Dancer. Festival page: raffle off, so no box at all', () => <Festival sw={false} />),
  '10-unread': fe('Dancer. Festival page: raffle not read, so no box at all', () => <Festival board={false} />),
};
