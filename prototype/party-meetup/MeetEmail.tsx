import type { CSSProperties } from 'react';

const SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
const SERIF = 'Georgia,"Times New Roman",serif';
const P: CSSProperties = { margin: '0 0 14px' };
const LINK: CSSProperties = { background: 'none', border: 0, padding: 0, minHeight: 44, color: '#f7ecd9', textDecoration: 'underline', fontFamily: SANS, fontSize: 13, cursor: 'pointer' };

type Props = {
  /** The owner's stacked logo. */
  logo: string;
  subject: string;
  /** Small line above the heading. */
  kicker: string;
  heading: string;
  firstName: string;
  lines: string[];
  /** The place, on the "Plan set" email only. */
  place?: string | null;
  button: string;
  /** Under the button. */
  hint: string;
  onButton: () => void;
  onStop: () => void;
};

/** One party chat email in the big-logo layout (the 30 Dec winner email). Drawn on screen: links are buttons here. */
const MeetEmail = ({ logo, subject, kicker, heading, firstName, lines, place = null, button, hint, onButton, onStop }: Props) => (
  <div data-testid="meet-email" style={{ background: '#151311', minHeight: '100%' }}>
    <div style={{ background: '#fff', color: '#1a1713', padding: '10px 12px', fontFamily: SANS, fontSize: 13, lineHeight: 1.4, borderBottom: '1px solid #ddd' }}>
      <div style={{ color: '#6b6357' }}>From: Bachata Calendar</div>
      <div style={{ fontSize: 15, fontWeight: 700, overflowWrap: 'anywhere' }}>{subject}</div>
    </div>
    <div style={{ padding: 12 }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        <div style={{ padding: '6px 0 10px', textAlign: 'center' }}>
          <img src={logo} width={230} alt="Bachata Calendar" style={{ display: 'block', width: 230, maxWidth: '100%', height: 'auto', margin: '0 auto', border: 0 }} />
        </div>
        <div style={{ background: '#f7ecd9', color: '#1a1713', borderRadius: 16, padding: '24px 20px', fontFamily: SANS, fontSize: 16, lineHeight: 1.5, textAlign: 'left', overflowWrap: 'anywhere' }}>
          <p style={{ margin: '0 0 6px', fontSize: 13, lineHeight: '18px', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#6b6357' }}>{kicker}</p>
          <h1 style={{ margin: 0, padding: '0 0 16px', fontFamily: SERIF, fontSize: 27, lineHeight: 1.2, fontWeight: 700, color: '#1a1713' }}>{heading}</h1>
          <p style={P}>Hi {firstName},</p>
          {lines.map((l) => <p key={l} style={P}>{l}</p>)}
          {place && (
            <div style={{ margin: '4px 0 6px', background: '#fffaf0', border: '2px dashed #cbbd9f', borderRadius: 12, padding: '14px 16px' }}>
              <p style={{ margin: '0 0 4px', fontSize: 13, lineHeight: '18px', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#6b6357' }}>The place</p>
              <p style={{ margin: 0, fontSize: 19, lineHeight: '24px', fontWeight: 800, color: '#1a1713' }}>{place}</p>
            </div>
          )}
          <button type="button" data-testid="meet-email-button" onClick={onButton} style={{ display: 'block', width: '100%', margin: '20px 0 0', padding: '16px 12px', background: '#ec3458', border: 0, borderRadius: 12, fontFamily: SANS, fontSize: 17, lineHeight: '22px', fontWeight: 700, color: '#ffffff', textAlign: 'center', cursor: 'pointer' }}>{button}</button>
          <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: '20px', color: '#6b6357', textAlign: 'center' }}>{hint}</p>
          <div style={{ margin: '24px 0 0', padding: '16px 0 0', borderTop: '2px dashed #cbbd9f', lineHeight: 1.4 }}>
            <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: 22, color: '#1a1713' }}>Let&rsquo;s dance,</p>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#1a1713' }}>Ricky</p>
            <p style={{ margin: 0, fontSize: 13, color: '#6b6357' }}>Bachata Calendar &middot; bachatacalendar.co.uk</p>
          </div>
        </div>
        <div style={{ padding: '10px 12px 6px', textAlign: 'center' }}>
          <button type="button" data-testid="meet-email-stop" onClick={onStop} style={LINK}>Stop emails for tonight</button>
          <p style={{ margin: 0, fontFamily: SANS, fontSize: 12, lineHeight: 1.5, color: '#9d9589', textAlign: 'center' }}>You get this email because you joined tonight&rsquo;s party chat on Bachata Calendar.</p>
        </div>
      </div>
    </div>
  </div>
);

export default MeetEmail;
