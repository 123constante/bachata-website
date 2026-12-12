import { optimizedImageUrl } from '@/lib/imageCdn';
import { NationalityFlag } from '@/components/people/NationalityFlag';

// ============================================================
// DJ turntable + the shared gig type.
// ============================================================

// --- shared gig type ----------------------------------------
export type DjGig = {
  eventId: string;
  name: string;
  startTime: string | null;
  location: string | null;
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'DJ';
}

/** The turntable: vinyl grooves spin; the portrait stays still and prominent. 188px on the classic hero; the portrait box (inset 15%) is what the flag pins to. */
export function DjTurntable({ name, photoUrl, nationalityCode, size = 188 }: {
  name: string;
  photoUrl: string | null;
  nationalityCode?: string | null;
  size?: number;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size, animation: 'dj-float 6s ease-in-out infinite' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: 'repeating-radial-gradient(circle,#17121a 0 2px,#0c0a0f 2px 5px)',
          boxShadow: '0 26px 60px rgba(0,0,0,0.75), 0 0 0 1px rgba(246,241,234,0.08), inset 0 0 40px rgba(0,0,0,0.6)',
          animation: 'dj-spin 9s linear infinite',
        }}
      >
        {!photoUrl ? (
          <div
            style={{
              position: 'absolute',
              inset: '32%',
              borderRadius: '50%',
              overflow: 'hidden',
              background: 'conic-gradient(from 200deg,#FBEFC4,#E7BE6E 40%,#D2A350 70%,#FBEFC4)',
              boxShadow: 'inset 0 0 12px rgba(0,0,0,0.25)',
            }}
          />
        ) : null}
      </div>
      {/* initials sit OUTSIDE the spinning disc so the text stays still; no spindle dot
          over them (review 7a) */}
      {!photoUrl ? (
        <div style={{ position: 'absolute', inset: '32%' }} className="flex items-center justify-center">
          <span style={{ color: '#0C0A0D', fontWeight: 800, fontSize: Math.round((17 * size) / 188), letterSpacing: '0.12em' }}>
            {initials(name)}
          </span>
        </div>
      ) : null}
      {photoUrl ? (
        <div
          style={{
            position: 'absolute',
            inset: '15%',
            borderRadius: '50%',
            overflow: 'hidden',
            boxShadow: '0 0 0 3px rgba(231,190,110,0.55), 0 0 0 6px rgba(10,8,11,0.92), inset 0 0 24px rgba(0,0,0,0.5)',
          }}
        >
          <img src={optimizedImageUrl(photoUrl, 480)} alt={name} className="h-full w-full object-cover" loading="eager" />
        </div>
      ) : null}
      <div style={{ position: 'absolute', inset: '15%', pointerEvents: 'none' }}>
        <NationalityFlag code={nationalityCode} size={Math.round(size * 0.7)} />
      </div>
    </div>
  );
}
