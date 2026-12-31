// COPY of src/modules/dancer-app/screens/nights/PartyQuietRow.tsx for the meet-up drawing. Changes: no "Leave <day>" link,
// "We'll tell you" (was "email you"), opens at 5 (./opens).
import { useNavigate } from 'react-router-dom';
import { dateParts } from '@/modules/dancer-app/screens/nights/nightsDates';
import { OPENS_AT, moreToOpen } from './opens';
import type { PartyDay } from '@/modules/dancer-app/screens/nights/partyWeekApi';
import { CityList, DayStrip, listNames, type PosterCityPick } from '@/modules/dancer-app/screens/nights/partyCardParts';
import '@/modules/dancer-app/screens/nights/partyQuietRow.css';

type Props = {
  day: PartyDay;
  days: PartyDay[];
  tonight: boolean;
  more: boolean;
  busy: boolean;
  away: string[];
  err: string | null;
  onJoin: () => void;
  onToggleMore: () => void;
  onPickDay: (date: string) => void;
  cityPick?: PosterCityPick;
};

/** Home chat row (Look D): left text, one control on the right. Same data and handlers as PartyPosterCard. */
const PartyQuietRow = ({ day, days, tonight, more, busy, away, err, onJoin, onToggleMore, onPickDay, cityPick }: Props) => {
  const nav = useNavigate();
  const wd = dateParts(day.date).fullWeekday;
  const when = tonight ? 'tonight' : wd;
  const poss = tonight ? <>Tonight&rsquo;s</> : <>{wd}&rsquo;s</>;
  const open = day.state === 'open';
  const closed = day.state === 'left' || day.state === 'closed';
  const inNight = day.state === 'in' || open;
  const left = moreToOpen(day.joined);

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
    <section className="pq-card" aria-label="Group chat for a night" data-testid="party-poster-card" data-state={day.state}>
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
              {day.state === 'in' && <>We&rsquo;ll tell you when it opens. </>}
              {day.state === 'none' && <>Only chat members see your name. </>}
              {open && <>Only chat members see your name. Mute or report anytime. </>}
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
      {more && <DayStrip days={days} selected={day.date} busy={busy} onPick={onPickDay} wrapClass="pq-days" dayClass="pq-day" />}
      {showCityPick && cityPick && <CityList pick={cityPick} busy={busy} cls={{ wrap: 'pq-cities', note: 'pq-small', error: 'pq-err', button: 'pq-cbtn' }} />}
    </section>
  );
};

export default PartyQuietRow;
