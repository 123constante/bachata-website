import { useEffect } from 'react';
import { YOURE_IN_MS } from '../neonMotion';
import './neon.css';

/** The 2-second "You're in" moment. No buttons: it advances itself via onDone. */
export const YoureIn = ({ firstName, onDone }: { firstName: string; onDone: () => void }) => {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    const t = setTimeout(onDone, YOURE_IN_MS);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="neon" data-testid="youre-in">
      <div className="neon-body" style={{ marginTop: 52 }}>
        <h1 className="fh1" style={{ font: '30px Anton,sans-serif', margin: '6px 0 0' }}>
          You&rsquo;re in, {firstName}! &#127881;
        </h1>
        <p data-testid="youre-in-sub" style={{ margin: '8px 0 14px' }}>Welcome to the London bachata scene.</p>
        <div className="peekbar" data-testid="youre-in-bar" style={{ marginTop: 'auto', padding: '16px 22px 28px' }}>
          <b style={{ display: 'block', font: '28px Anton,sans-serif', textTransform: 'uppercase' }}>Make your profile shine</b>
          <span>Add a bio and links so dancers know you.</span>
        </div>
      </div>
    </div>
  );
};
