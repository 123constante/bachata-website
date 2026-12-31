import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import bachataCalendarLogo from '@/assets/brand/bachata-calendar-logo.png';
import { useSearch } from '@/components/search/SearchProvider';
import { WHATSAPP_GROUP_URL } from '@/lib/contactLinks';
import { flags } from '@/lib/featureFlags';

// navV3 phone header (mockup docs/design/nav-v3-mockup.html.md, values copied as is).
// C4: row 1 = Search | logo | Menu (44px), row 2 = four equal labelled buttons (66px). Explicit px: the phone
// html font-size is ~13.5px. Only mounted when flags.navV3; md:hidden.
// The style block also lifts --app-header-h to 114px on phones, which the header
// box and the AppChrome spacer read (60px when this bar is not mounted).
export const NAV_V3_CSS = `
@media (max-width:767.98px){:root{--app-header-h:114px}}
.nv3-btn{flex:1 1 0;width:auto;min-width:0;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:8px;color:hsl(var(--foreground));text-decoration:none;background:none;border:0;padding:0;cursor:pointer}
.nv3-btn b{font-size:11px;font-weight:700;letter-spacing:.01em;color:hsl(var(--foreground));line-height:1}
.nv3-btn i{font-style:normal;font-size:24px;line-height:1;display:block;animation:nv3-bob 1.1s ease-in-out infinite}
.nv3-btn.nv3-d1 i{animation-delay:.18s}.nv3-btn.nv3-d2 i{animation-delay:.36s}.nv3-btn.nv3-d3 i{animation-delay:.54s}
.nv3-btn.nv3-wa i{height:24px;display:grid;place-items:center}
.nv3-btn.nv3-wa svg{width:24px;height:24px;fill:#25D366}
.nv3-top{width:44px;height:44px;display:grid;place-items:center;color:#f3ead2;background:none;border:0;padding:0;cursor:pointer;border-radius:8px}
.nv3-top svg{width:23px;height:23px;stroke-width:2;stroke-linecap:round}
.nv3-top:focus-visible{outline:2px solid hsl(var(--primary));outline-offset:-2px}
.nv3-btn:focus-visible{outline:2px solid hsl(var(--primary));outline-offset:-2px}
@keyframes nv3-bob{0%,100%{transform:translateY(0)}35%{transform:translateY(-5px)}60%{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.nv3-btn i{animation:none}}
@media (max-width:767.98px){
#app-header{overflow:hidden;transition:height .2s ease}
html.nv3-hidden #app-header{height:48px}
.sticky[class*=--app-header-h],.vl-pinned{transition:top .2s ease}
html.nv3-hidden .sticky[class*=--app-header-h],html.nv3-hidden .vl-pinned{--app-header-h:48px}
}
@media (prefers-reduced-motion:reduce){#app-header,.sticky[class*=--app-header-h],.vl-pinned{transition:none}}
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

const WA_PATH =
  'M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 0 0 1.51 5.26l-.999 3.648 3.978-1.207zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z';

const Emoji = ({ to, glyph, label, delay }: { to: string; glyph: string; label: string; delay?: string }) => (
  <Link to={to} className={delay ? `nv3-btn ${delay}` : 'nv3-btn'} data-testid={`nav-v3-${label.toLowerCase()}`}>
    <i aria-hidden="true">{glyph}</i>
    <b>{label}</b>
  </Link>
);

/** Row 2 slides away on scroll down and returns on any scroll up. Stays at the page top, while a menu or
 *  search is open, and on pages too short to scroll. --app-header-h on :root never changes, so nothing jumps. */
function useHideRow2(pinned: boolean) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, Math.min(window.scrollY, max)); // iOS rubber band
      if (y < 114 || max < 200 || y < last) setHidden(false);
      else if (y > last + 4) setHidden(true);
      else return;
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('nv3-hidden', hidden && !pinned);
    return () => document.documentElement.classList.remove('nv3-hidden');
  }, [hidden, pinned]);
}

export const NavV3Bar = ({ homePath, profile, menuOpen, onMenu, onMenuPreload }: Props) => {
  const { openSearch, open: searchOpen } = useSearch();
  useHideRow2(menuOpen || searchOpen);
  const profileBody = (
    <>
      <i aria-hidden="true">{'\u{1F60E}'}</i>
      <b>Profile</b>
    </>
  );

  return (
    <div className="md:hidden" data-testid="nav-v3-bar">
      <style>{NAV_V3_CSS}</style>
      <div className="flex items-center justify-between h-[44px] px-[6px]">
        <button type="button" onClick={openSearch} className="nv3-top" aria-label="Search events, venues, people" data-testid="header-search-phone">
          <Search aria-hidden="true" />
        </button>
        <Link to={homePath} className="flex items-center no-underline" aria-label="Bachata Calendar home">
          <img src={bachataCalendarLogo} alt="Bachata Calendar" width={1639} height={192} className="h-[20px] w-auto" loading="eager" decoding="async" />
        </Link>
        <button
          type="button"
          onClick={onMenu}
          onPointerEnter={onMenuPreload}
          onFocus={onMenuPreload}
          className="nv3-top"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          data-testid="header-menu-button"
        >
          <Menu aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="Main" className="flex items-center h-[66px] px-[12px] pb-[6px] gap-0">
        <Emoji to="/raffles" glyph={'\u{1F381}'} label="Raffles" />
        <Emoji to="/dancers" glyph={'\u{1F483}'} label="Dancers" delay="nv3-d1" />
        <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer" className="nv3-btn nv3-wa nv3-d2" data-testid="nav-v3-community">
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={WA_PATH} /></svg>
          </i>
          <b>Community</b>
        </a>
        {profile.kind === 'account' && profile.external ? (
          <a href={profile.href} className="nv3-btn nv3-d3" aria-label="Your account" data-testid="header-account-link">{profileBody}</a>
        ) : (
          <Link
            to={profile.href}
            className="nv3-btn nv3-d3"
            aria-label={profile.kind === 'signin' ? 'Sign in' : 'Your account'}
            data-testid={profile.kind === 'account' ? 'header-account-link' : profile.kind === 'signin' ? 'header-sign-in-link' : 'nav-v3-profile'}
          >
            {profileBody}
          </Link>
        )}
        {flags.courseEveryone && (
          <Link to="/add-course" className="nv3-btn" data-act="add-event" data-testid="nav-v3-add-event">
            <i aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 13, background: '#ffa600', color: '#000', font: '700 22px/25px system-ui', textAlign: 'center' }}>+</i>
            <b>Add event</b>
          </Link>
        )}
      </nav>
    </div>
  );
};
