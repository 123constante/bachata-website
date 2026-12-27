// The live teacher page (restore look) with the new claim box. Real parts; made-up data.
import { TopRow } from '@/modules/person-page/restore/TopRow';
import { Header } from '@/modules/person-page/restore/Header';
import { TeacherCards } from '@/modules/person-page/restore/TeacherDjCards';
import { rt } from '@/modules/person-page/restore/tokens';

const CARD = { kind: 'teacher' as const, title: 'Teacher', headline: '6 years teaching', styles: ['Sensual', 'Dominican'], next: [], noClassesNote: 'No classes coming up', emptyNote: null };
const ABOUT = { bio: 'I teach sensual bachata for beginners and improvers.', from: 'Spain', languages: 'English, Spanish', instagram: null, website: null };

const box = { borderRadius: 14, border: `1px solid ${rt.rule}`, background: 'rgba(255,255,255,0.05)', padding: 12, textAlign: 'center' as const };
const main = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 48, borderRadius: 10, border: 0, background: rt.accent, color: rt.onAccent, fontSize: 15, fontWeight: 700, fontFamily: rt.fonts.body, cursor: 'pointer' };

export const TeacherPage = ({ name, city, photo, owner, onClaim, onEdit }: { name: string; city: string; photo?: string; owner: 'free' | 'mine' | 'taken'; onClaim: () => void; onEdit: () => void }) => (
  <div style={{ background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px', minHeight: '100%' }}>
    <div className="mx-auto" style={{ maxWidth: 480, padding: '0 12px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <TopRow backHref="/teachers" shareUrl="https://example.invalid/teachers/carlos" shareTitle={`${name} on Bachata Calendar`} />
      <Header name={name} photo={photo} nationality="ES" city={city} />
      {owner === 'free' ? (
        <div style={box} data-testid="claim-box">
          <button type="button" style={main} onClick={onClaim} data-testid="claim">Is this you?</button>
          <p style={{ margin: '8px 0 0', color: rt.mute, fontSize: 12 }}>Make this page yours. Free.</p>
        </div>
      ) : null}
      {owner === 'mine' ? (
        <div style={box} data-testid="mine-box">
          <p style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700 }}>This is your page</p>
          <button type="button" style={main} onClick={onEdit}>Edit my page</button>
        </div>
      ) : null}
      <TeacherCards card={CARD} about={ABOUT} state="loaded" />
    </div>
  </div>
);
