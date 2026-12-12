import { useNavigate } from 'react-router-dom';
import { dateParts } from './nightsDates';
import type { PartyDay } from './partyWeekApi';
import type { PosterCityPick } from './PartyPosterCard';
import './partyQuietRow.css';

const OPENS_AT = 7;

type Props = {
  day: PartyDay;
  days: PartyDay[];
  tonight: boolean;
  more: boolean;
  busy: boolean;
  away: string[];
  err: string | null;
  onJoin: () => void;
  onLeave: () => void;
  onToggleMore: () => void;
  onPickDay: (date: string) => void;
  cityPick?: PosterCityPick;
};

const listNames = (n: string[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);

/** Home chat row (Look D): left text, one control on the right. Same data and handlers as PartyPosterCard. */
const PartyQuietRow = ({ day, days, tonight, more, busy, away, err, onJoin, onLeave, onToggleMore, onPickDay, cityPick }: Props) => {
  const nav = useNavigate();
  const wd = dateParts(day.date).fullWeekday;
  const when = tonight ? 'tonight' : wd;
  const poss = tonight ? <>Tonight&rsquo;s</> : <>{wd}&rsquo;s</>;
  const open = day.state === 'open';
  const closed = day.state === 'left' || day.state === 'closed';
  const inNight = day.state === 'in' || open;
  const joined = day.joined;
  const left = joined !== null && joined >= 3 && joined < OPENS_AT ? OPENS_AT - joined : null;

  let title: React.ReactNode;
  let line: React.ReactNode;
  if (open) { title = <>{poss} chat is open</>; line = 'Chat is open!'; }
  else if (closed) { title = <>{poss} chat</>; line = <>This night&rsquo;s chat has closed for you.</>; }
  else if (inNight) { title = <>&#10003; You&rsquo;re in {tonight ? <>tonight&rsquo;s</> : <>{wd}&rsquo;s</>} chat</>; line = `Opens when ${OPENS_AT} dancers are in.`; }
  else { title = <>Meet dancers {when}</>; line = `Join the group chat. It opens when ${OPENS_AT} dancers are in.`; }

  const moreBtn = (
    <button type="button" className="pq-lnk" aria-expanded={more} onClick={onToggleMore} data-testid="poster-more">
      {more ? <>Hide nights</> : <>Other nights</>}
    </button>
  );
  const showCityPick = day.state === 'none' && !!cityPick;

  return (
    <section className="pq" aria-label="Group chat for a night" data-testid="party-poster-card" data-state={day.state}>
      <div className="pq-row">
        <div className="pq-text">
          <h4>{title}</h4>
          {err ? (
            <p className="pq-err" role="alert" data-testid="party-week-error">{err}</p>
          ) : (
            <p className="pq-line">{line}</p>
          )}
          {!closed && (
            <p className="pq-small">
              {day.state === 'none' && away.length > 0 && <>You&rsquo;re in for {listNames(away)}. </>}
              {day.state === 'in' && <>We&rsquo;ll email you when it opens. </>}
              {day.state === 'none' && <>Only chat members see your name. </>}
              {open && <>Only chat members see your name. Mute or report anytime. </>}
              {day.state === 'in' && (
                <button type="button" className="pq-lnk" disabled={busy} onClick={onLeave} data-testid="poster-leave">Leave {wd}</button>
              )}
              {moreBtn}
            </p>
          )}
          {closed && <p className="pq-small">{moreBtn}</p>}
        </div>
        {!showCityPick && day.state === 'none' && (
          <button type="button" className="pq-btn pq-ob" disabled={busy} onClick={onJoin} data-testid="poster-join">
            {away.length > 0 ? <>Join {wd} too</> : <>Count me in</>}
          </button>
        )}
        {day.state === 'in' && <span className="pq-pill">{left !== null ? `${left} more to open` : `Waiting for ${OPENS_AT}`}</span>}
        {open && (
          <button type="button" className="pq-btn" onClick={() => nav(`/app/party-chat/${day.chatId}`)} data-testid="party-open-chat">Open the chat</button>
        )}
      </div>
      {more && (
        <div className="pq-days" role="group" aria-label="Pick a night">
          {days.map((d) => {
            const p = dateParts(d.date);
            const mine = d.state === 'in' || d.state === 'open';
            const cls = ['pq-day', d.date === day.date ? 'sel' : '', mine ? 'in' : ''].filter(Boolean).join(' ');
            return (
              <button key={d.date} type="button" className={cls} aria-label={`${p.fullWeekday} ${p.day}${mine ? ", you're in" : ''}`} aria-pressed={d.date === day.date} disabled={busy} onClick={() => onPickDay(d.date)} data-testid={`poster-day-${d.date}`}>
                {p.weekday}
                <b>{p.day}</b>
              </button>
            );
          })}
        </div>
      )}
      {showCityPick && cityPick && (
        <div className="pq-cities" data-testid="poster-city-pick">
          <p className="pq-small">Join your city&rsquo;s group.</p>
          {cityPick.cities === null && !cityPick.error && (
            <button type="button" className="pq-cbtn" disabled data-testid="party-join-loading">Join the group</button>
          )}
          {cityPick.error && (
            <>
              <p className="pq-err">Could not load cities. Try again</p>
              <button type="button" className="pq-cbtn" disabled={cityPick.retrying} onClick={cityPick.onRetry} data-testid="party-cities-retry">Try again</button>
            </>
          )}
          {!cityPick.error && cityPick.cities?.map((c) => (
            <button key={c.id} type="button" className="pq-cbtn" disabled={busy} onClick={() => cityPick.onPick(c.id)} data-testid="party-city-row">{c.name}</button>
          ))}
        </div>
      )}
    </section>
  );
};

export default PartyQuietRow;
