// COPY of src/modules/dancer-app/screens/nights/PartyPosterCard.tsx for the meet-up drawing. Changes: no "Leave <day>" link,
// "We'll tell you" (was "email you"), opens at 5 (./opens).
import { useNavigate } from 'react-router-dom';
import { dateParts } from '@/modules/dancer-app/screens/nights/nightsDates';
import { joinedLine } from './opens';
import type { PartyDay } from '@/modules/dancer-app/screens/nights/partyWeekApi';
import { CityList, DayStrip, listNames, type PosterCityPick } from '@/modules/dancer-app/screens/nights/partyCardParts';
import '@/modules/dancer-app/screens/nights/partyPosterCard.css';

type Props = {
  day: PartyDay;
  days: PartyDay[];
  tonight: boolean;
  more: boolean;
  busy: boolean;
  /** Full weekday names of the OTHER nights the dancer is in, in date order ("Saturday", "Sunday"). */
  away: string[];
  onJoin: () => void;
  onToggleMore: () => void;
  onPickDay: (date: string) => void;
  cityPick?: PosterCityPick;
};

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
 * week query, the selected night, join and the city list. Mockup idea B, spec n1..n4.
 */
const PartyPosterCard = ({ day, days, tonight, more, busy, away, onJoin, onToggleMore, onPickDay, cityPick }: Props) => {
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
      {more && <DayStrip days={days} selected={day.date} busy={busy} onPick={onPickDay} wrapClass="days" dayClass="day" />}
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
              <>We&rsquo;ll tell you when it opens.</>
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
        {day.state === 'in' && moreBtn('btn')}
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
      {day.state === 'none' && cityPick && <CityList pick={cityPick} busy={busy} cls={{ wrap: 'cities', note: 'msg sm', error: 'err', button: 'btn ghost' }} />}
    </section>
  );
};

export default PartyPosterCard;
