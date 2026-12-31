// Mockup only: joins the show-only parts to the made-up situation. At build, real reads and saves take this file's place.
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MeetCard from './MeetCard';
import MeetPickStrip from './MeetPickStrip';
import WhichParty from './WhichParty';
import JoinedSheet, { JoinedAfter } from './JoinedSheet';
import MeetWhere, { MeetPlanPost } from './MeetWhere';
import PartyChatScreen from './PartyChatScreen';
import { CITY, NEED, TODAY, dateLine } from './data';
import { addIdea, addPlace, agree, backParty, chatPath, closeSheet, myPlaces, pick, pickParty, reportIdea, reportPlace, setIdeaDraft, setMsgDraft, setPlaceDraft, useScene } from './store';

// ---- the phone's own Back button ----
// One entry in the phone's history while a join card, "Which party?" or an after-screen is up, so Back closes that and stays on the page.
let entry = false;
let skip = 0;
let onPhoneBack: (() => void) | null = null;
window.addEventListener('popstate', () => {
  if (skip > 0) { skip -= 1; return; }
  if (!entry) return;
  entry = false;
  onPhoneBack?.();
});
/** Back on "Which party?" records nothing; Back on the join card is "Not now" (or "Done" once something is picked). */
export const PhoneBack = () => {
  const s = useScene();
  const any = s.options.some((o) => o.on);
  const step = s.askParty ? 'party' : s.sheet ? `sheet-${s.sheet}` : null;
  onPhoneBack = () => {
    if (s.askParty) backParty();
    else if (s.sheet === 'card') closeSheet(any ? 'done' : 'skip');
    else closeSheet(null);
  };
  useEffect(() => {
    if (step && !entry) { entry = true; window.history.pushState({ pm: step }, ''); }
    // Closed by a tap on the screen: take our entry off the phone's history too.
    else if (!step && entry) { entry = false; skip += 1; window.history.back(); }
  }, [step]);
  return null;
};

/** The card, or "Which party?" while that is being asked. */
export const CardBody = ({ foot }: { foot: boolean }) => {
  const s = useScene();
  if (s.askParty) return <WhichParty city={CITY} parties={s.parties} unsure={s.unsure} goneName={s.goneName} onPick={pickParty} onBack={backParty} />;
  const any = s.options.some((o) => o.on);
  return (
    <MeetCard
      options={s.options}
      locked={s.mine === 'closed'}
      canAddIdea={!s.ideaMine}
      draft={s.ideaDraft}
      onDraft={setIdeaDraft}
      ideaNote={s.ideaNote}
      onPick={pick}
      onAddIdea={addIdea}
      onReport={reportIdea}
      foot={!foot ? 'none' : any ? 'done' : 'skip'}
      onDone={() => closeSheet('done')}
      onSkip={() => closeSheet('skip')}
    />
  );
};

/** Right after joining: the whole screen. */
export const SheetHost = () => {
  const s = useScene();
  const nav = useNavigate();
  if (!s.sheet) return null;
  const open = s.mine === 'open';
  const after = (title: string, closedLine: string, openLine: string) => (
    <JoinedAfter title={title} line={open ? openLine : closedLine} button={open ? 'Open the chat' : 'OK'} onOk={() => { closeSheet(null); if (open) nav(chatPath); }} />
  );
  return (
    <JoinedSheet dateLine={dateLine(TODAY)} joined={s.joined} need={NEED} chatOpen={open}>
      {s.sheet === 'card' ? <CardBody foot />
        : s.sheet === 'done' ? after('Got it.', 'We will tell you when the chat opens.', 'Now say hello in the chat.')
        : after('No problem.', 'The card will be in the chat.', 'The card stays at the top of the chat.')}
    </JoinedSheet>
  );
};

/** Back before the chat opens: your picks, still there. More can be added; none can be taken back. */
export const MyPicks = () => {
  const s = useScene();
  if (s.mine !== 'in' || s.sheet) return null;
  return (
    <div className="pmu" data-testid="meet-my-picks">
      <div className="ph">
        <p className="when">The chat opens at {NEED}</p>
        <CardBody foot={false} />
      </div>
    </div>
  );
};

// Only the message list moves: the card is its first row.
const toCard = () => { const list = document.querySelector('[data-testid="party-chat-list"]'); if (list) list.scrollTop = 0; };

export const ChatRoute = () => {
  const s = useScene();
  const w = s.where;
  const plan = w?.places.find((p) => p.id === w.planId) ?? null;
  const any = s.options.some((o) => o.on);
  const posts = w ? [
    {
      key: 'where', at: w.at,
      node: <MeetWhere want={w.want} wantCount={w.wantCount} places={w.places} planId={w.planId} closed={s.mine === 'closed'} canAdd={myPlaces(s) < 3} draft={s.placeDraft} onDraft={setPlaceDraft} placeNote={s.placeNote} onAdd={addPlace} onAgree={agree} onReport={reportPlace} />,
    },
    ...(plan && w.planAt ? [{ key: 'plan', at: w.planAt, node: <MeetPlanPost want={w.want} place={plan.text} /> }] : []),
  ] : [];
  return (
    <PartyChatScreen
      menuOpen={s.menuOpen}
      draft={s.msgDraft}
      onDraft={setMsgDraft}
      pinned={s.mine === 'open' && !any && !s.askParty ? <MeetPickStrip onGo={toCard} /> : null}
      top={<div className="pmu"><div className="ph"><CardBody foot={false} /></div></div>}
      posts={posts}
    />
  );
};
