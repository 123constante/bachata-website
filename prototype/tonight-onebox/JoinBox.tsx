import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RetryNotice } from '@/modules/home-map/cards/cards';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import type { TonightMeet } from '@/components/tonight/meetApi';
import { FULL_WORDS, PAUSED_WORDS } from '@/components/tonight/useTonightMeet';

const OPENS_AT = 5;
const SIGNATURES = [
  'M2 14c6-12 9-12 10-2s5-12 9-6 3 8 8 2 6-6 10-2 6 2 12-1',
  'M2 10c4 6 8-10 12-2s3 8 7 0 6-6 9 2 8 2 12-4 6 2 10 2',
  'M3 16c2-14 6-14 8-4s6-10 10-4 4 6 8 0 8-4 12 2 5 0 9-2',
  'M2 12c5-8 8 8 12 0s6-8 9 0 5 6 9-2 7-2 10 2 6 0 10-3',
];
const BANNED_HELP = dancerMessageUsUrl('Hi! I cannot join the party chat. Please can you help?');

type Props = {
  /** null = still loading, or `failed`. */
  meet: TonightMeet | null;
  failed: boolean;
  offline: boolean;
  busy: 'join' | null;
  error: string | null;
  onJoin: () => void;
  onRetry: () => void;
  /** The meet-up question, shown inside the wide box. */
  card?: ReactNode;
};

/** In for tonight and the chat not open yet: the box takes the full width. */
export const isWide = (m: TonightMeet | null): boolean =>
  m !== null && !m.mine.otherCity && m.mine.state === 'joined' && !m.chatOpen;

/** Why there is no Join button, or null when joining is possible. */
const blockedWords = (m: TonightMeet): string | null => {
  if (m.mine.state === 'banned') return 'You can\u2019t use party chats at the moment.';
  if (m.mine.otherCity) return `You\u2019re already in ${m.mine.otherCityName ? `the ${m.mine.otherCityName}` : 'another city\u2019s'} chat tonight.`;
  if (m.mine.state === 'left') return 'You left tonight\u2019s chat.';
  if (m.paused) return PAUSED_WORDS;
  return m.full && m.mine.state === 'none' ? FULL_WORDS : null;
};

const countWords = (m: TonightMeet): string => {
  if (m.chatOpen) return 'The chat is open';
  if (m.joined >= OPENS_AT) return 'The chat is opening';
  return m.joined === 0 ? `${OPENS_AT} people open the chat` : `${OPENS_AT - m.joined} more and the chat opens`;
};

const Body = ({ meet: m, busy, error, onJoin }: Props & { meet: TonightMeet }) => {
  const { state, chatId, otherCity, lastNightChatId } = m.mine;
  const blocked = blockedWords(m);
  const inHere = !otherCity && (state === 'joined' || state === 'open');
  const canJoin = state === 'none' && !blocked;
  const n = Math.min(m.joined, OPENS_AT);
  const others = Math.max(0, inHere ? n - 1 : n);
  const joinButton = (
    <button type="button" className="btn" disabled={busy !== null} aria-busy={busy === 'join' || undefined} onClick={onJoin} data-testid="tonight-join">
      {busy === 'join' ? <>Joining&hellip;</> : 'Join the chat'}
    </button>
  );
  return (
    <>
      <p className="cnt" data-testid="tonight-count">{inHere && state === 'joined' ? <>You&rsquo;re in. </> : null}{countWords(m)}</p>
      <ol aria-label={`${m.joined} joined`}>
        {Array.from({ length: OPENS_AT }, (_, i) => {
          if (i < others) {
            return <li key={i} className="in"><b>{i + 1}</b><svg width="96" height="22" viewBox="0 0 64 22" aria-hidden="true"><path d={SIGNATURES[i % 4]} fill="none" stroke="#c5ccd6" strokeWidth="1.6" strokeLinecap="round" /></svg></li>;
          }
          if (i === others && inHere) return <li key={i} className="youin"><b>{i + 1}</b><span>You</span><em aria-hidden="true">&#10003;</em></li>;
          if (i === others && canJoin) return <li key={i} className="me"><b>{i + 1}</b>{joinButton}</li>;
          return <li key={i}><b>{i + 1}</b></li>;
        })}
      </ol>
      {canJoin && others >= OPENS_AT && <div className="after">{joinButton}</div>}
      {state === 'open' && chatId && <div className="after"><Link className="btn" to={`/app/party-chat/${chatId}`} data-testid="tonight-open-chat">Open the chat</Link></div>}
      {error && <p className="err" role="alert" data-testid="tonight-join-error">{error}</p>}
      {blocked && <p className="say" data-testid="tonight-blocked">{blocked}</p>}
      {state === 'banned' && <a className="lnk" href={BANNED_HELP} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>}
      {lastNightChatId && <Link className="lnk" to={`/app/party-chat/${lastNightChatId}`} data-testid="tonight-last-night">Open last night&rsquo;s chat</Link>}
      <div className="tiny">
        {state !== 'banned' && <>Closes tomorrow 12:00. No phone number shared.</>}
        {state === 'open' && <> Mute or report anytime.</>}
        {state === 'joined' && (
          <>
            {' '}We&rsquo;ll tell you when it opens.
          </>
        )}
      </div>
    </>
  );
};

/** Five circles in place of the five lines, then the question. */
const Wide = ({ meet: m, error, card }: Props & { meet: TonightMeet }) => {
  const others = Math.max(0, Math.min(m.joined, OPENS_AT) - 1);
  return (
    <>
      <p className="cnt" data-testid="tonight-count">You&rsquo;re in. {countWords(m)}</p>
      <ol className="dots" aria-label={`${m.joined} joined`}>
        {Array.from({ length: OPENS_AT }, (_, i) => (
          <li key={i} className={i < others ? 'in' : i === others ? 'youin' : undefined}>
            <b>{i === others ? <>&#10003;</> : i + 1}</b>
          </li>
        ))}
      </ol>
      {error && <p className="err" role="alert" data-testid="tonight-join-error">{error}</p>}
      {m.paused ? <p className="say" data-testid="tonight-blocked">{PAUSED_WORDS}</p> : card}
      {m.mine.lastNightChatId && <Link className="lnk" to={`/app/party-chat/${m.mine.lastNightChatId}`} data-testid="tonight-last-night">Open last night&rsquo;s chat</Link>}
      <div className="tiny">Closes tomorrow 12:00. No phone number shared. We&rsquo;ll tell you when it opens.</div>
    </>
  );
};

/** Tonight's group chat: five numbered lines, the next free one is the button. */
const JoinBox = (p: Props) => (
  <section className="cb" data-testid="tonight-join-box" aria-label="Tonight&rsquo;s meet-up">
    <p className="eb">Tonight&rsquo;s meet-up</p>
    {p.meet && isWide(p.meet) ? <Wide {...p} meet={p.meet} /> : (
      <>
        <h2>Drinks before? After-party?</h2>
        <p className="sub">Chat tonight with who&rsquo;s going out.</p>
        {p.meet ? <Body {...p} meet={p.meet} /> : p.failed ? (
          <RetryNotice message={p.offline ? 'No signal' : 'We couldn\u2019t load the chat just now.'} onRetry={p.onRetry} />
        ) : (
          <div role="status" aria-label="Loading the chat">
            <p className="cnt">&nbsp;</p>
            <ol aria-hidden="true">{Array.from({ length: OPENS_AT }, (_, i) => <li key={i}><b>{i + 1}</b></li>)}</ol>
          </div>
        )}
      </>
    )}
  </section>
);

export default JoinBox;
