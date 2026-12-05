import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Search, UserRound } from 'lucide-react';
import bachataCalendarLogo from '@/assets/brand/bachata-calendar-logo.png';
import { useCity } from '@/contexts/CityContext';
import { useSearch } from '@/components/search/SearchProvider';
import { buildCityPath } from '@/lib/cityPath';
import { DEFAULT_CITY_SLUG } from '@/lib/pageCity';

// navV3 phone header (mockup docs/design/nav-v3-mockup.html.md, values copied as is).
// Row 1 = logo (48px), row 2 = six labelled buttons (66px). Explicit px: the phone
// html font-size is ~13.5px. Only mounted when flags.navV3; md:hidden.
// The style block also lifts --app-header-h to 114px on phones, which the header
// box and the AppChrome spacer read (60px when this bar is not mounted).
export const NAV_V3_CSS = `
@media (max-width:767.98px){:root{--app-header-h:114px}}
.nv3-btn{width:54px;height:58px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:8px;color:hsl(var(--foreground));text-decoration:none;background:none;border:0;padding:0;cursor:pointer}
.nv3-btn b{font-size:11px;font-weight:700;letter-spacing:.01em;color:hsl(var(--foreground));line-height:1}
.nv3-btn i{font-style:normal;font-size:24px;line-height:1;display:block;animation:nv3-bob 1.1s ease-in-out infinite}
.nv3-btn.nv3-d1 i{animation-delay:.18s}.nv3-btn.nv3-d2 i{animation-delay:.36s}
.nv3-btn.nv3-st i{animation:none;height:24px;display:grid;place-items:center}
.nv3-btn.nv3-st svg{width:23px;height:23px;stroke-width:2;stroke-linecap:round}
.nv3-btn.nv3-st,.nv3-btn.nv3-st b{color:hsl(var(--muted-foreground))}
.nv3-btn:focus-visible{outline:2px solid hsl(var(--primary));outline-offset:-2px}
@keyframes nv3-bob{0%,100%{transform:translateY(0)}35%{transform:translateY(-5px)}60%{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.nv3-btn i{animation:none}}
`;

export type NavV3Profile =
  | { kind: 'account'; href: string; external: boolean }
  | { kind: 'signin'; href: string }
  | { kind: 'pending'; href: string };

type Props = {
  homePath: string;
  profile: NavV3Profile;
  menuOpen: boolean;
  onMenu: () => void;
  onMenuPreload?: () => void;
};

const Emoji = ({ to, glyph, label, delay }: { to: string; glyph: string; label: string; delay?: string }) => (
  <Link to={to} className={delay ? `nv3-btn ${delay}` : 'nv3-btn'} data-testid={`nav-v3-${label.toLowerCase()}`}>
    <i aria-hidden="true">{glyph}</i>
    <b>{label}</b>
  </Link>
);

const Label = ({ icon, label }: { icon: ReactNode; label: string }) => (
  <>
    <i aria-hidden="true">{icon}</i>
    <b>{label}</b>
  </>
);

export const NavV3Bar = ({ homePath, profile, menuOpen, onMenu, onMenuPreload }: Props) => {
  const { openSearch } = useSearch();
  const { citySlug } = useCity();
  // No city yet = the site default city, so the href is never /city/undefined/map.
  const mapHref = buildCityPath(citySlug || DEFAULT_CITY_SLUG, 'map');
  const profileBody = <Label icon={<UserRound aria-hidden="true" />} label="Profile" />;

  return (
    <div className="md:hidden" data-testid="nav-v3-bar">
      <style>{NAV_V3_CSS}</style>
      <div className="flex items-center justify-center h-[48px] px-[6px]">
        <Link to={homePath} className="flex items-center no-underline" aria-label="Bachata Calendar home">
          <img src={bachataCalendarLogo} alt="Bachata Calendar" width={1639} height={192} className="h-[20px] w-auto" loading="eager" decoding="async" />
        </Link>
      </div>
      <nav aria-label="Main" className="flex items-center justify-between h-[66px] px-[10px] pb-[6px]">
        <button type="button" onClick={openSearch} className="nv3-btn nv3-st" aria-label="Search events, venues, people" data-testid="header-search-phone">
          <Label icon={<Search aria-hidden="true" />} label="Search" />
        </button>
        <Emoji to="/account/my-tickets" glyph={'\u{1F39F}\u{FE0F}'} label="Tickets" />
        <Emoji to={mapHref} glyph={'\u{1F5FA}\u{FE0F}'} label="Map" delay="nv3-d1" />
        <Emoji to="/dancers" glyph={'\u{1F483}'} label="Dancers" delay="nv3-d2" />
        {profile.kind === 'account' && profile.external ? (
          <a href={profile.href} className="nv3-btn nv3-st" aria-label="Your account" data-testid="header-account-link">{profileBody}</a>
        ) : (
          <Link
            to={profile.href}
            className="nv3-btn nv3-st"
            aria-label={profile.kind === 'signin' ? 'Sign in' : 'Your account'}
            data-testid={profile.kind === 'account' ? 'header-account-link' : profile.kind === 'signin' ? 'header-sign-in-link' : 'nav-v3-profile'}
          >
            {profileBody}
          </Link>
        )}
        <button
          type="button"
          onClick={onMenu}
          onPointerEnter={onMenuPreload}
          onFocus={onMenuPreload}
          className="nv3-btn nv3-st"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          data-testid="header-menu-button"
        >
          <Label icon={<Menu aria-hidden="true" />} label="Menu" />
        </button>
      </nav>
    </div>
  );
};
