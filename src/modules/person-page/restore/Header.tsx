import { Link } from 'react-router-dom';
import { nationalityLabel } from '@/components/people/nationality';
import { flagArtMarkup } from '@/components/people/flagArt';
import { cityLabel, initials, publicName } from '../facts';
import { roleTabs } from '../frame/roleTabsModel';
import { usePhotoFallback } from '../frame/usePhotoFallback';
import type { PersonRole } from '../personRoles';
import { rt } from './tokens';

/** The heading: the public name, or "Dancer" on every page when there is none (S7, never "Teacher"). */
const headerName = (name: string | null | undefined): string => publicName(name) ?? 'Dancer';

/**
 * Photo (or initials circle) with the flag sticker, name and city (SPEC.md div.top / div.av / .flagimg).
 * The flag artwork is flagArt.ts (S8): nothing drawn here. No valid country: no sticker, no gap.
 */
export function Header({ name, photo, nationality, city }: { name: string | null | undefined; photo: string | null | undefined; nationality: unknown; city: string | null | undefined }) {
  const big = headerName(name);
  const flag = nationalityLabel(nationality);
  const place = cityLabel(city);
  const { showPhoto, imgProps } = usePhotoFallback(photo || null);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center', color: rt.ink, fontFamily: rt.fonts.body }}>
      <div style={{ position: 'relative', width: 104, height: 104 }}>
        <div data-photo={showPhoto ? 'photo' : 'initials'} style={{
            width: 104, height: 104, borderRadius: '50%', border: '3px solid #13203A', background: showPhoto ? 'transparent' : rt.accent, color: rt.onAccent, overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: rt.fonts.heading, fontWeight: 700, fontSize: 34, boxSizing: 'border-box' }}>
          {showPhoto ? (
            <img {...imgProps} src={photo as string} alt="" loading="eager" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            // Nameless: "DA" from the "Dancer" heading (SPEC dancer-with-no-name); a name keeps the live initials rule.
            publicName(name) ? initials(name) : 'DA'
          )}
        </div>
        {flag ? (
          <svg
            role="img"
            aria-label={flag.ariaLabel}
            data-nationality-flag={flag.code}
            viewBox="0 0 30 20"
            preserveAspectRatio="xMidYMid slice"
            style={{ position: 'absolute', top: -2, right: -8, width: 36, height: 26, border: '3px solid #fff', borderRadius: 6, transform: 'rotate(12deg)', boxShadow: '0 3px 8px rgba(0,0,0,0.67)', boxSizing: 'border-box', background: '#fff' }}
            // Static artwork from flagArt.ts (a generic flag's letters are reduced to A-Z there).
            dangerouslySetInnerHTML={{ __html: flagArtMarkup(flag.code) }}
          />
        ) : null}
      </div>
      <h1 style={{ margin: 0, fontFamily: rt.fonts.heading, fontWeight: 700, fontSize: 22, lineHeight: '28px' }}>{big}</h1>
      {place ? <p style={{ margin: 0, fontSize: 12, lineHeight: '17.4px', color: rt.soft }}>{place}</p> : null}
    </div>
  );
}

/**
 * The role tabs in the restored look (SPEC.md div.roles). Targets, labels and order come from the live
 * model (frame/roleTabsModel.ts): restyled, not re-derived. A one-role person gets nothing.
 */
/** The one drawn order of the role tabs (mockup: Dancer, Teacher, DJ; the live Team tab goes last). */
export const TAB_DRAW: readonly PersonRole[] = ['dancer', 'teacher', 'dj'];

export function Tabs({ roles, current, slug }: { roles: readonly PersonRole[]; current: PersonRole; slug: string | null | undefined }) {
  const found = roleTabs(roles, current, slug);
  if (!found) return null;
  // Drawn in TAB_DRAW order; which tabs exist, labels and targets stay with roleTabs().
  const tabs = [...found].sort((a, b) => TAB_DRAW.indexOf(a.role) - TAB_DRAW.indexOf(b.role));
  return (
    <nav aria-label="Roles" data-testid="restore-tabs" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: 'rgba(255,255,255,0.05)', border: `1px solid ${rt.rule}`, fontFamily: rt.fonts.body }}>
      {tabs.map((t) => (
        <Link
          key={t.role}
          to={t.href}
          aria-current={t.current ? 'page' : undefined}
          style={{
            flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10,
            fontSize: 13, fontWeight: 600, textDecoration: 'none',
            ...(t.current ? { background: 'rgba(255,255,255,0.12)', color: rt.ink } : { color: rt.mute }),
          }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
