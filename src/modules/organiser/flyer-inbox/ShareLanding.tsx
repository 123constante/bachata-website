// Where an Android share lands: what happened to the picture, and what to do next.
import { useEffect, useMemo, type ReactNode } from 'react';
import type { SharedPicture } from './shareStore';

function Btn({ children, onClick, line }: { children: ReactNode; onClick: () => void; line?: boolean }) {
  return (
    <button type="button" className={`p3-btn${line ? ' p3-btn-line' : ''}`} style={{ width: '100%', minHeight: 50 }} onClick={onClick}>{children}</button>
  );
}

/** The button held at the bottom of the screen. */
function Bar({ children, why }: { children: ReactNode; why?: string }) {
  return (
    <div className="p3-tray" style={{ gap: 8, paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}>
      {children}
      {why && <p className="p3-note" style={{ textAlign: 'center' }}>{why}</p>}
    </div>
  );
}

/** The picture as it is on this phone. */
function Pic({ picture }: { picture: SharedPicture }) {
  const src = useMemo(() => URL.createObjectURL(new Blob([picture.bytes], { type: picture.type })), [picture]);
  useEffect(() => () => URL.revokeObjectURL(src), [src]);
  return <img loading="eager" decoding="async" src={src} alt="The flyer you shared" style={{ width: 112, display: 'block', flex: 'none', borderRadius: 10 }} />;
}

const WAITS = 'You can go back to WhatsApp. It waits in your inbox, and nothing on the calendar changes until you say so.';
const SAYS = {
  sending: { now: 'Sending it now.', rest: 'Keep this open for a moment.', note: 'If you leave before it is sent, it is kept on this phone and sent the next time you open the inbox.' },
  offline: { now: 'No signal.', rest: 'It is kept on this phone.', note: 'It sends when you have signal and the inbox is open. Nothing on the calendar changes until you say so.' },
  reading: { now: 'Reading it now.', rest: 'About a minute.', note: WAITS },
  already: { now: 'You already had this one.', rest: 'No second card was made.', note: WAITS },
};

export type Landing = { kind: 'got'; stage: keyof typeof SAYS; picture?: SharedPicture } | { kind: 'instagram' };

export default function ShareLanding({ landing, toInbox }: { landing: Landing; toInbox: () => void }) {
  if (landing.kind === 'got') {
    const says = SAYS[landing.stage];
    return (
      <div className="p3-stack" data-testid="share-got">
        <h1 className="p3-name">Got it</h1>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          {landing.picture && <Pic picture={landing.picture} />}
          <div className="p3-grow" role="status">
            <p style={{ margin: 0 }}><b>{says.now}</b> {says.rest}</p>
            <p className="p3-note" style={{ marginTop: 6 }}>{says.note}</p>
          </div>
        </div>
        <Bar why="or press Back to return to WhatsApp"><Btn onClick={toInbox}>Open the inbox</Btn></Bar>
      </div>
    );
  }
  return (
    <div className="p3-stack" data-testid="share-instagram">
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
