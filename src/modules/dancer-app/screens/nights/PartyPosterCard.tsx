import { useNavigate } from 'react-router-dom';
import { dateParts } from './nightsDates';
import { joinedLine } from './partyWeekApi';
import type { PartyDay } from './partyWeekApi';
import './partyPosterCard.css';

/** Inline city picker for a dancer with no usable home city (same markup as PartyWeekPicker's Other city list). */
export type PosterCityPick = {
  cities: { id: string; name: string }[] | null;
  error: boolean;
  retrying?: boolean;
  onPick: (cityId: string) => void;
  onRetry: () => void;
};

type Props = {
  day: PartyDay;
  days: PartyDay[];
  tonight: boolean;
  more: boolean;
  busy: boolean;
  /** Full weekday names of the OTHER nights the dancer is in, in date order ("Saturday", "Sunday"). */
  away: string[];
  onJoin: () => void;
  onLeave: () => void;
  onToggleMore: () => void;
  onPickDay: (date: string) => void;
  cityPick?: PosterCityPick;
};

/** "Saturday", "Saturday and Sunday", "Saturday, Sunday and Monday". */
const listNames = (n: string[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);

/** Red highlight on the first "N more" or bare number, as the mockup's span. */
const Big = ({ text }: { text: string }) => {
  const m = /\d+ more|\d+/.exec(text);
  if (!m) return <div className="big">{text}</div>;
  return (
    <div className="big" data-testid="poster-big">
      {text.slice(0, m.index)}
      <span>{m[0]}</span>
      {text.slice(m.index + m[0].length)}
    </div>
  );
};

/**
 * Nights poster card (W1: component only, nothing mounts it). Presentational: the caller owns the
 * week query, the selected night, join / leave and the city list. Mockup idea B, spec n1..n4.
 */
const PartyPosterCard = ({ day, days, tonight, more, busy, away, onJoin, onLeave, onToggleMore, onPickDay, cityPick }: Props) => {
  const nav = useNavigate();
  const wd = dateParts(day.date).fullWeekday;
  const open = day.state === 'open';
  const closed = day.state === 'left' || day.state === 'closed';
  const inNight = day.state === 'in' || open;
  const line = joinedLine(inNight, day.joined);
  const moreBtn = (cls: string) => (
    <button type="button" className={cls} aria-expanded={more} onClick={onToggleMore} data-testid="poster-more">
      {more ? <>Hide nights</> : <>Other nights</>}
    </button>
  );

  return (
    <section className="ppc" aria-label="Group chat for a night" data-testid="party-poster-card" data-state={day.state}>
      {!open && !closed && (
        <div className="sticker" data-testid="poster-sticker">
          <b>{line.sticker.num}</b>
          <span className="mono">{line.sticker.label}</span>
        </div>
      )}
      <h4><span>{tonight ? <>Tonight&rsquo;s</> : <>{wd}&rsquo;s</>} group chat</span></h4>
      {more && (
        <div className="days" role="group" aria-label="Pick a night">
          {days.map((d) => {
            const p = dateParts(d.date);
            const mine = d.state === 'in' || d.state === 'open';
            const cls = ['day', d.date === day.date ? 'sel' : '', mine ? 'in' : ''].filter(Boolean).join(' ');
            return (
              <button key={d.date} type="button" className={cls} aria-label={`${p.fullWeekday} ${p.day}${mine ? ", you're in" : ''}`} aria-pressed={d.date === day.date} disabled={busy} onClick={() => onPickDay(d.date)} data-testid={`poster-day-${d.date}`}>
                {p.weekday}
                <b>{p.day}</b>
              </button>
            );
          })}
        </div>
      )}
      {closed ? (
        <p className="msg sm">This night&rsquo;s chat has closed for you.</p>
      ) : (
        <>
          <div className="line">
            {open ? <div className="big"><span>Chat is open!</span></div> : <Big text={line.big} />}
            {inNight && <span className="yes" data-testid="poster-stamp">In</span>}
          </div>
          {line.count && !open && (
            <div className="crowd"><span className="mono" data-testid="poster-count">{line.count}</span></div>
          )}
          <p className="msg sm" data-testid="poster-note">
            {day.state === 'in' ? (
              <>We&rsquo;ll email you when it opens in this app.</>
            ) : (
              <>
                {!inNight && away.length > 0 ? <>You&rsquo;re in for {listNames(away)}. </> : null}
                Only chat members see your name. Mute or report anytime.
              </>
            )}
          </p>
        </>
      )}
      <div className="acts">
        {open && (
          <>
            <button type="button" className="btn" onClick={() => nav(`/app/party-chat/${day.chatId}`)} data-testid="party-open-chat">Open the chat</button>
            {moreBtn('btn ghost sm')}
          </>
        )}
        {day.state === 'in' && (
          <>
            {moreBtn('btn')}
            <button type="button" className="lnk" disabled={busy} onClick={onLeave} data-testid="poster-leave">Leave {wd}</button>
          </>
        )}
        {day.state === 'none' && !cityPick && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={onJoin} data-testid="poster-join">
              {away.length > 0 ? <>Join {wd} too</> : <>Count me in</>}
            </button>
            {moreBtn('btn ghost sm')}
          </>
        )}
        {(closed || (day.state === 'none' && cityPick)) && moreBtn('btn ghost sm')}
      </div>
      {day.state === 'none' && cityPick && (
        <div className="cities" data-testid="poster-city-pick">
          <p className="msg sm">Join your city&rsquo;s group.</p>
          {cityPick.cities === null && !cityPick.error && (
            <button type="button" className="btn ghost" disabled data-testid="party-join-loading">Join the group</button>
          )}
          {cityPick.error && (
            <>
              <p className="err">Could not load cities. Try again</p>
              <button type="button" className="btn ghost" disabled={cityPick.retrying} onClick={cityPick.onRetry} data-testid="party-cities-retry">Try again</button>
            </>
          )}
          {!cityPick.error && cityPick.cities?.map((c) => (
            <button key={c.id} type="button" className="btn ghost" disabled={busy} onClick={() => cityPick.onPick(c.id)} data-testid="party-city-row">{c.name}</button>
          ))}
        </div>
      )}
    </section>
  );
};

export default PartyPosterCard;
