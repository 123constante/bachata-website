// Where an Android share lands: what happened to the picture, and what to do next.
import { Bar, Btn, Pic, type ScreenProps } from './parts';
import { stateFor } from './data';

export default function ShareLanding({ state, set }: ScreenProps) {
  const toInbox = () => set({ ...stateFor('inbox'), done: state.done });
  if (state.screen === 'wa') {
    return (
      <div className="p3-stack">
        <h1 className="p3-name">Got it</h1>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <Pic title="EXAMPLE" hue={0} width={112} />
          <div className="p3-grow">
            <p style={{ margin: 0 }}><b>Reading it now.</b> About a minute.</p>
            <p className="p3-note" style={{ marginTop: 6 }}>You can go back to WhatsApp. It waits in your inbox, and nothing on the calendar changes until you say so.</p>
          </div>
        </div>
        <Bar why="or press Back to return to WhatsApp"><Btn onClick={toInbox}>Open the inbox</Btn></Bar>
      </div>
    );
  }
  return (
    <div className="p3-stack">
      <h1 className="p3-name">Instagram sent a link, not the picture</h1>
      <p className="p3-note">We can only read a picture. It takes three taps:</p>
      <div className="p3-card">
        <ol style={{ margin: 0, paddingLeft: 22, listStyle: 'decimal' }}>
          <li>Go back to Instagram and open the flyer.</li>
          <li>Take a screenshot.</li>
          <li>Tap <b>Share</b> on the screenshot and pick <b>Flyer inbox</b>.</li>
        </ol>
      </div>
      <p className="p3-note">Nothing was added to your inbox.</p>
      <Bar><Btn line onClick={toInbox}>Open the inbox</Btn></Bar>
    </div>
  );
}
