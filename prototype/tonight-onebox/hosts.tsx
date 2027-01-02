// Mockup only: joins the show-only parts to the made-up situation. At build, a host that reads and saves for real takes its place.
import { useEffect } from 'react';
import MeetCard from '@/modules/dancer-app/screens/meetup/MeetCard';
import WhichParty from '@/modules/dancer-app/screens/meetup/WhichParty';
import JoinedSheet, { JoinedAfter } from '@/modules/dancer-app/screens/meetup/JoinedSheet';
import { CITY, NEED } from '../party-meetup/data';
import MeetPopup from '@/components/tonight/MeetPopup';
import MeetRounds from '@/components/tonight/MeetRounds';
import MeetAsk from './MeetAsk';
import { addIdea, closePop, openPop, pick, pickParty, report, set, setDraft, useScene } from './store';

const shortLabel = (l: string) => (l.startsWith('Meet at the party') ? 'Meet at the party' : l);
export const usePicked = () => useScene().options.filter((o) => o.on).map((o) => shortLabel(o.label));
/** The button is there only while in, waiting for the chat to open, and the question can be asked. */
export const useCanAsk = () => { const s = useScene(); return s.mine === 'joined' && !s.paused && !s.off && !s.banned && !s.otherCity; };

/** The phone's Back: first out of "Which party?", then out of the pop-up. Never off the page. */
export const PhoneBack = () => {
  const s = useScene();
  const depth = s.pop ? (s.ask ? 2 : 1) : 0;
  useEffect(() => { if (depth > 0) window.history.pushState({ meet: depth }, ''); }, [depth]);
  useEffect(() => {
    const back = () => (s.pop && s.ask ? set({ ask: false, error: null }) : s.pop ? closePop() : undefined);
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  });
  return null;
};

/** The dark pop-up. */
export const PopHost = ({ onOpenChat }: { onOpenChat: () => void }) => {
  const s = useScene();
  if (!s.pop) return null;
  const open = s.mine === 'open';
  const picked = s.options.some((o) => o.on);
  let body;
  if (s.status === 'loading') body = <div className="line" data-testid="meet-loading" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="stop"><i className="w" /></div>)}</div>;
  else if (s.status === 'failed') body = (
    <div data-testid="meet-failed">
      <p className="lockd" role="alert">We couldn&rsquo;t load this. Check your connection.</p>
      <button type="button" className="skip go" data-testid="meet-retry" onClick={() => set({ status: 'ready' })}>Try again</button>
    </div>
  );
  else if (s.standIn) body = (
    <div data-testid="meet-standin">
      <p className="lockd" role="status">{s.standIn}</p>
      <button type="button" className="skip go" onClick={closePop}>Close</button>
    </div>
  );
  else if (s.ask) body = <WhichParty city={CITY} parties={s.parties} unsure={s.unsure} goneName={s.goneName} error={s.error} onPick={pickParty} onBack={() => set({ ask: false, error: null })} />;
  else body = (
    <MeetRounds
      options={s.options} saving={s.saving} locked={s.locked} canAddIdea={s.canAddIdea} draft={s.draft} onDraft={setDraft} ideaError={s.error} ideaNote={s.note}
      onPick={pick} onAddIdea={addIdea} onReport={report} next={{ joined: s.joined, need: NEED }} onDone={open ? undefined : closePop}
    />
  );
  const asking = s.ask && s.status === 'ready' && !s.standIn;
  // A message stands alone: no question above it as if an answer were still wanted.
  const done = !!s.standIn || (s.locked && !picked);
  return <MeetPopup step={picked ? 'Your plan' : 'Last step'} question={asking ? 'Which party?' : done ? "Tonight\u2019s chat" : 'What are you up for tonight?'} hideQuestion={asking || done} onClose={closePop} onOpenChat={open ? onOpenChat : undefined}>{body}</MeetPopup>;
};

/** Today's "Chat is open" pop-up for the fifth to join. Not changed by this drawing. */
export const FifthSheet = () => {
  const s = useScene();
  if (!s.sheet) return null;
  const picked = s.options.some((o) => o.on);
  return (
    <JoinedSheet dateLine="" joined={s.joined} need={NEED} chatOpen>
      {s.step !== 'card' ? (
        <JoinedAfter
          title={s.step === 'done' ? 'Got it.' : 'No problem.'}
          line={s.step === 'done' ? 'Now say hello in the chat.' : 'The card stays at the top of the chat.'}
          button="Open the chat" onOk={() => set({ sheet: false })}
        />
      ) : s.ask ? <WhichParty city={CITY} parties={s.parties} unsure={s.unsure} goneName={s.goneName} error={s.error} onPick={pickParty} onBack={() => set({ ask: false })} /> : (
        <MeetCard
          options={s.options} saving={s.saving} canAddIdea={s.canAddIdea} draft={s.draft} onDraft={setDraft} ideaError={s.error} ideaNote={s.note}
          onPick={pick} onAddIdea={addIdea} onReport={report} foot={picked ? 'done' : 'skip'} onDone={() => set({ step: 'done' })} onSkip={() => set({ step: 'skip' })}
        />
      )}
    </JoinedSheet>
  );
};

/** Under a night card in the dancer app: the way back into the pop-up. Takes the place of the cream "my picks" card. */
export const MeetUnder = ({ night }: { night: unknown }) => {
  const picked = usePicked();
  const can = useCanAsk();
  if (!night || !can) return null;
  return <MeetAsk look="row" picked={picked} onOpen={openPop} />;
};
