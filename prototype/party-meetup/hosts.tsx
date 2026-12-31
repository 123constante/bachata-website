// Mockup only: joins the show-only parts to the made-up situation. At build, real reads and saves take this file's place.
import { useNavigate } from 'react-router-dom';
import MeetCard from './MeetCard';
import WhichParty from './WhichParty';
import JoinedSheet, { JoinedAfter } from './JoinedSheet';
import MeetWhere from './MeetWhere';
import PartyChatScreen from './PartyChatScreen';
import { CITY, NEED, TODAY, dateLine } from './data';
import { addIdea, addPlace, agree, chatPath, closeSheet, myPlaces, pick, pickParty, reportIdea, reportPlace, useScene } from './store';

/** The card, or "Which party?" while that is being asked. */
export const CardBody = ({ foot }: { foot: boolean }) => {
  const s = useScene();
  if (s.askParty) return <WhichParty city={CITY} parties={s.parties} unsure={s.unsure} goneName={s.goneName} onPick={pickParty} />;
  const any = s.options.some((o) => o.on);
  return (
    <MeetCard
      options={s.options}
      locked={s.mine === 'closed'}
      canAddIdea={!s.ideaMine}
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

export const ChatRoute = () => {
  const s = useScene();
  const w = s.where;
  return (
    <PartyChatScreen
      menuOpen={s.menuOpen}
      top={<div className="pmu"><div className="ph"><CardBody foot={false} /></div></div>}
      bottom={w ? (
        <MeetWhere want={w.want} wantCount={w.wantCount} places={w.places} planId={w.planId} closed={s.mine === 'closed'} canAdd={myPlaces(s) < 3} onAdd={addPlace} onAgree={agree} onReport={reportPlace} />
      ) : null}
    />
  );
};
