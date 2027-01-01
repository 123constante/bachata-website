// Show-only Me, Settings and their sub screens. Real data is read elsewhere and passed in.
import type { Card } from './parts';

export type Out = (where: string) => void;
const Row = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="row" onClick={onClick}><span>{label}</span><span>&rsaquo;</span></button>
);

export const Tabs = ({ onTab, onMe }: { onTab: Out; onMe: () => void }) => (
  <div className="tabs">
    {['Home', 'Nights', 'Tickets'].map((t) => <button type="button" key={t} onClick={() => onTab(t)}>{t}</button>)}
    <button type="button" className="on" onClick={onMe}>Me</button>
  </div>
);

export const MeHome = ({ card, hidden, pct, next, action, done, shareNote, onMain, onPublic, onShare, onEdit, onLink, onSettings, onAccount }: {
  card: Card; hidden: boolean; pct: number; next: string; action: string; done: boolean; shareNote: string;
  onMain: () => void; onPublic: () => void; onShare: () => void; onEdit: () => void; onLink: () => void; onSettings: () => void; onAccount: () => void;
}) => (
  <>
    <div className="strap" /><div className="clip" />
    {hidden ? (
      <div className="card warn">
        <b>Your profile is hidden</b>Your dancer profile is hidden. Only you can see it. You can show it again in Account settings.
        <button type="button" className="btn line" onClick={onAccount}>Open account settings</button>
      </div>
    ) : null}
    <div className="badge">
      <div className="face" style={{ overflow: 'hidden' }}>{card.photo ? <img src={card.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (card.name[0] || '?').toUpperCase()}</div>
      <div className="name">{card.name}</div>
      <p className="role">{card.line}</p>
      <div className="meter"><span>Profile strength</span><span>{pct}%</span></div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      <p className="next">{next}</p>
      <button type="button" className="btn" onClick={onMain}>{action}</button>
    </div>
    <div className="card send">
      <h2>Met someone dancing? Send them your page.</h2>
      <p>{hidden ? 'Your profile is hidden, so there is no public page to see or share.' : 'Have a look first, so you know what they will see.'}</p>
      <div className="two">
        <button type="button" className="btn line" disabled={hidden} onClick={onPublic}>See my public page</button>
        <button type="button" className="btn ink" disabled={hidden} onClick={onShare}>Share my page</button>
      </div>
      <p className="msg">{shareNote}</p>
    </div>
    <div className="card">
      {done ? null : <Row label="Edit my profile" onClick={onEdit} />}
      <Row label="Have tickets under another email?" onClick={onLink} />
      <Row label="Settings" onClick={onSettings} />
    </div>
  </>
);

export const SettingsScreen = ({ onOut, onFeedback, onInstall }: { onOut: Out; onFeedback: () => void; onInstall: () => void }) => (
  <>
    <h1>Settings</h1>
    <div className="card">
      <Row label="Account settings" onClick={() => onOut('Account settings')} />
      <Row label="Your areas" onClick={() => onOut('Your areas')} />
      <Row label="Run events? Become an organiser" onClick={() => onOut('The organiser area')} />
      <Row label="Send feedback: what&rsquo;s missing?" onClick={onFeedback} />
      <Row label="Help and message us" onClick={() => onOut('WhatsApp, with a help message ready')} />
      <Row label="Add to my phone&rsquo;s home screen" onClick={onInstall} />
      <Row label="Terms" onClick={() => onOut('Terms')} />
      <Row label="Privacy policy" onClick={() => onOut('Privacy policy')} />
    </div>
    <button type="button" className="btn line" onClick={() => onOut('The Bachata Calendar website')}>&larr; Back to the Bachata Calendar website</button>
  </>
);

export type LinkState = { step: 1 | 2; email: string; code: string; linked: string; sure: boolean; message: string };
export const LinkScreen = ({ v, set, onSend, onCheck, onUnlink }: { v: LinkState; set: (v: Partial<LinkState>) => void; onSend: () => void; onCheck: () => void; onUnlink: () => void }) => (
  <>
    <h1>Link another email</h1>
    {v.linked ? (
      <>
        <b>Linked accounts</b>
        <div className="card" style={{ marginTop: 8 }}><div className="row"><span>{v.linked}</span><button type="button" className="chip" onClick={() => set({ sure: true })}>Unlink</button></div></div>
        {v.sure ? (
          <div className="card warn">
            <b>Unlink {v.linked}? Its tickets stop showing here.</b>
            <button type="button" className="btn" onClick={onUnlink}>Unlink</button>
            <button type="button" className="btn line" onClick={() => set({ sure: false })}>Keep</button>
          </div>
        ) : null}
      </>
    ) : null}
    {v.step === 1 ? (
      <>
        <p className="out">Type the other email. We send it a code.</p>
        <p style={{ margin: '12px 0 0' }}><input type="email" placeholder="you@example.com" value={v.email} onChange={(e) => set({ email: e.target.value })} /></p>
        <button type="button" className="btn" onClick={onSend}>Send code</button>
      </>
    ) : (
      <>
        <p className="out">We sent a code to {v.email}. Enter the 6-digit code to show its tickets on this account.</p>
        <p style={{ margin: '12px 0 0' }}><input inputMode="numeric" maxLength={6} placeholder="6-digit code" value={v.code} onChange={(e) => set({ code: e.target.value })} /></p>
        <button type="button" className="btn" onClick={onCheck}>Done</button>
        <button type="button" className="btn line" onClick={() => set({ message: 'We sent a new code.' })}>Send a new code</button>
        <button type="button" className="btn line" onClick={() => set({ step: 1, message: '' })}>Change email</button>
      </>
    )}
    <p className="msg">{v.message}</p>
  </>
);

export const FeedbackScreen = ({ kind, onKind, text, onText, message, onSend }: { kind: string; onKind: (v: string) => void; text: string; onText: (v: string) => void; message: string; onSend: () => void }) => (
  <>
    <h1>Send feedback</h1>
    <div className="chips">{['Something else', 'Something is broken', 'An idea', 'I like it'].map((k) => <button type="button" key={k} className={kind === k ? 'chip on' : 'chip'} onClick={() => onKind(k)}>{k}</button>)}</div>
    <textarea rows={5} placeholder="What is missing, broken or good? Write it in your own words." value={text} onChange={(e) => onText(e.target.value)} />
    <button type="button" className="btn" onClick={onSend}>Send</button>
    <p className="msg">{message}</p>
  </>
);

export const InstallScreen = () => (
  <>
    <h1>Add to my phone&rsquo;s home screen</h1>
    <b>iPhone or iPad (Safari)</b>
    <ol><li>Open this page in Safari.</li><li>Tap the Share button (the square with an arrow).</li><li>Scroll down and tap Add to Home Screen.</li><li>Tap Add.</li></ol>
    <b>Android (Chrome)</b>
    <ol><li>Open this page in Chrome.</li><li>Tap the menu (three dots) at the top right.</li><li>Tap Add to Home screen.</li><li>Tap Add.</li></ol>
  </>
);
