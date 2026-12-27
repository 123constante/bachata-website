// MOCKUP ONLY. Public page states with no coming night (grid row 5: no date, old link).
// Same look as NightNotes' FinishedNightCard; wording is the approved page's (page.html lines 427 and 434).
import { fmtDay } from './data';

const CARD = { background: '#24352c', border: '1.5px solid #5d7a6a', color: '#fff' } as const;

/** "No date announced yet. Your last night was ..." */
export const NoDateCard = ({ name, lastNight }: { name: string; lastNight: string }) => (
  <div data-testid="public-no-date" className="mx-auto mt-6 max-w-[430px] rounded-xl px-3 py-4 text-center" style={CARD}>
    <div className="text-[13px] font-semibold opacity-90">{name}</div>
    <div className="mt-1 text-[15px] font-bold">No date announced yet. Your last night was {fmtDay(lastNight)}.</div>
  </div>
);

/** Old link to a night that already happened: the night stays on screen, marked as happened. */
export const HappenedCard = ({ name, date }: { name: string; date: string }) => (
  <div data-testid="public-happened" className="mx-auto mt-6 max-w-[430px] rounded-xl px-3 py-4 text-center" style={CARD}>
    <div className="text-[13px] font-semibold opacity-90">{name}</div>
    <div className="mt-1 text-[15px] font-bold">{fmtDay(date)}</div>
    <div className="mt-1 text-[12px] opacity-90">This night has happened.</div>
  </div>
);
