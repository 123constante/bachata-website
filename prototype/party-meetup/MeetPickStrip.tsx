import './meetCard.css';

/**
 * Pinned above the chat's messages while this person has picked nothing: the chat opens at its newest message,
 * so the card at the top is off screen. One tap goes up to the card. Gone after any pick.
 */
const MeetPickStrip = ({ onGo }: { onGo: () => void }) => (
  <div className="pmu pin">
    <button type="button" data-testid="meet-pick-strip" onClick={onGo}>
      <span><b>Pick tonight</b><small>Say what you are up for and see who&rsquo;s in.</small></span>
      <i aria-hidden="true">&uarr;</i>
    </button>
  </div>
);

export default MeetPickStrip;
