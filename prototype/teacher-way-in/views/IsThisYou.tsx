// "Is this you?" in three of the site's looks. Props only: the chosen one moves into the app.
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import DoorLook from '@/modules/organiser/doors/DoorLook';
import '@/modules/teachers-directory/teachers.css';

export type TeacherCard = { name: string; city: string; photo: string };
type Props = { teacher: TeacherCard; onYes: () => void; onNo: () => void };

const TITLE = 'Is this you?';
const SUB = 'This teacher page is already on the calendar. Make it yours.';
const YES = 'Yes, this is me';
const NO = 'No, not me';
const NOTE = 'We email you a code. No password.';

const Face = ({ t, size, radius = '50%' }: { t: TeacherCard; size: number; radius?: string }) => (
  <img src={t.photo} alt={t.name} width={size} height={size} style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', display: 'block', margin: '0 auto 12px' }} />
);

export const PosterLook = ({ teacher, onYes, onNo }: Props) => (
  <div className="dancer-app" data-look="poster" style={{ minHeight: '100%' }}>
    <PosterFrame onBack={onNo}>
      <h1>{TITLE}</h1>
      <p>{SUB}</p>
      <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
        <Face t={teacher} size={160} radius="14px" />
        <b style={{ display: 'block', fontSize: 22 }}>{teacher.name}</b>
        <span>Teacher in {teacher.city}</span>
      </div>
      <div style={{ marginTop: 'auto', paddingTop: 20 }}>
        <button type="button" className="poster-signup-go" onClick={onYes}>{YES}</button>
        <p className="poster-signup-why" style={{ textAlign: 'center' }}>{NOTE}</p>
        <button type="button" className="poster-signup-q" onClick={onNo}>{NO}</button>
      </div>
    </PosterFrame>
  </div>
);

export const WhiteLook = ({ teacher, onYes, onNo }: Props) => (
  <DoorLook>
    <h1 style={{ fontSize: 28, lineHeight: '32px', fontWeight: 800, margin: '0 0 8px' }}>{TITLE}</h1>
    <p style={{ margin: '0 0 18px', color: '#6b5f57', fontSize: 15 }}>{SUB}</p>
    <div className="d-card" style={{ textAlign: 'center', padding: 18 }}>
      <Face t={teacher} size={160} />
      <b style={{ display: 'block', fontSize: 20 }}>{teacher.name}</b>
      <span className="d-mut">Teacher in {teacher.city}</span>
    </div>
    <div style={{ marginTop: 'auto', paddingTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={{ margin: 0, textAlign: 'center', color: '#6b5f57', fontSize: 13 }}>{NOTE}</p>
      <button type="button" onClick={onYes} style={{ minHeight: 52, borderRadius: 99, border: 0, background: '#1d0a03', color: '#fff', fontWeight: 700, fontSize: 16 }}>{YES}</button>
      <button type="button" onClick={onNo} style={{ minHeight: 52, borderRadius: 99, border: '1.5px solid #e8e2dc', background: '#fff', color: '#1d0a03', fontWeight: 700, fontSize: 16 }}>{NO}</button>
    </div>
  </DoorLook>
);

export const DarkLook = ({ teacher, onYes, onNo }: Props) => (
  <div className="cm-page tcd">
    <div className="cm-wrap">
      <div className="cm-hero">
        <h1 className="cm-h1">Is this<br /><b>you?</b></h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{SUB}</p>
      </div>
      <div style={{ textAlign: 'center', border: '1px solid var(--line)', borderRadius: 14, background: 'var(--ink-2)', padding: 18 }}>
        <Face t={teacher} size={160} />
        <b style={{ display: 'block', fontSize: 22, color: '#fff' }}>{teacher.name}</b>
        <span style={{ color: 'var(--muted)' }}>Teacher in {teacher.city}</span>
      </div>
      <button type="button" className="cm-btn cm-btn-or" style={{ width: '100%', marginTop: 16 }} onClick={onYes}>{YES}</button>
      <p style={{ margin: '8px 0', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>{NOTE}</p>
      <button type="button" onClick={onNo} style={{ display: 'block', width: '100%', minHeight: 48, borderRadius: 10, border: '1px solid var(--ring)', background: 'transparent', color: 'var(--cream)', fontWeight: 700 }}>{NO}</button>
    </div>
  </div>
);
