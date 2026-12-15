import { dateParts } from './nightsDates';
import type { PartyDay } from './partyWeekApi';

/** Inline city picker for a dancer with no usable home city (same markup as PartyWeekPicker's Other city list). */
export type PosterCityPick = {
  cities: { id: string; name: string }[] | null;
  error: boolean;
  retrying?: boolean;
  onPick: (cityId: string) => void;
  onRetry: () => void;
};

/** "Saturday", "Saturday and Sunday", "Saturday, Sunday and Monday". */
export const listNames = (n: string[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);

type DayStripProps = { days: PartyDay[]; selected: string; busy: boolean; onPick: (date: string) => void; wrapClass: string; dayClass: string };

export const DayStrip = ({ days, selected, busy, onPick, wrapClass, dayClass }: DayStripProps) => (
  <div className={wrapClass} role="group" aria-label="Pick a night">
    {days.map((d) => {
      const p = dateParts(d.date);
      const mine = d.state === 'in' || d.state === 'open';
      const cls = [dayClass, d.date === selected ? 'sel' : '', mine ? 'in' : ''].filter(Boolean).join(' ');
      return (
        <button key={d.date} type="button" className={cls} aria-label={`${p.fullWeekday} ${p.day}${mine ? ", you're in" : ''}`} aria-pressed={d.date === selected} disabled={busy} onClick={() => onPick(d.date)} data-testid={`poster-day-${d.date}`}>
          {p.weekday}
          <b>{p.day}</b>
        </button>
      );
    })}
  </div>
);

type CityListProps = { pick: PosterCityPick; busy: boolean; cls: { wrap: string; note: string; error: string; button: string } };

export const CityList = ({ pick, busy, cls }: CityListProps) => (
  <div className={cls.wrap} data-testid="poster-city-pick">
    <p className={cls.note}>Join your city&rsquo;s group.</p>
    {pick.cities === null && !pick.error && (
      <button type="button" className={cls.button} disabled data-testid="party-join-loading">Join the group</button>
    )}
    {pick.error && (
      <>
        <p className={cls.error}>Could not load cities. Try again</p>
        <button type="button" className={cls.button} disabled={pick.retrying} onClick={pick.onRetry} data-testid="party-cities-retry">Try again</button>
      </>
    )}
    {!pick.error && pick.cities?.map((c) => (
      <button key={c.id} type="button" className={cls.button} disabled={busy} onClick={() => pick.onPick(c.id)} data-testid="party-city-row">{c.name}</button>
    ))}
  </div>
);
