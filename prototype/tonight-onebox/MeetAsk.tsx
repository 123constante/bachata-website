// The button that opens the pop-up again. Show-only.
// `box`: inside Tonight's dark join box, in that box's own styles. `row`: under a night card in the dancer app.
import '@/components/tonight/meetPopup.css';

type Props = {
  look: 'box' | 'row';
  /** What this person picked so far, as drawn on the card ("After-party"). Empty: nothing yet. */
  picked: string[];
  /** "tonight", or "on Saturday" for a later night. */
  when?: string;
  onOpen: () => void;
};

const MeetAsk = ({ look, picked, when = 'tonight', onOpen }: Props) => {
  const any = picked.length > 0;
  const mine = any ? <>{picked[0]}{picked.length > 1 ? <> +{picked.length - 1}</> : null}</> : null;
  if (look === 'row') {
    return (
      <button type="button" className={any ? 'tnp-ask on' : 'tnp-ask'} data-testid="meet-ask" onClick={onOpen}>
        <span className="d" aria-hidden="true" />
        <span className="t">{any ? <><small>You picked</small>{mine}</> : <>What are you up for {when}?</>}</span>
        <span className="go">{any ? <>See who</> : <>Pick</>}</span>
      </button>
    );
  }
  return any ? (
    <>
      <p className="say" data-testid="meet-mine">You picked: {mine}</p>
      <button type="button" className="lnk" data-testid="meet-ask" onClick={onOpen}>See who&rsquo;s in</button>
    </>
  ) : (
    <div className="after"><button type="button" className="btn" data-testid="meet-ask" onClick={onOpen}>Pick your plan</button></div>
  );
};

export default MeetAsk;
