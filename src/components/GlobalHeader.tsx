import { Suspense, useEffect, useState, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCity } from '@/contexts/CityContext';
import { buildCityPath } from '@/lib/cityPath';
import { ChevronLeft, Menu, Search, UserRound } from 'lucide-react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import bachataCalendarLogo from '@/assets/brand/bachata-calendar-logo.png';
import { HeaderSearch } from '@/components/search/HeaderSearch';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { useSearch } from '@/components/search/SearchProvider';
import { cn } from '@/lib/utils';
import { flags } from '@/lib/featureFlags';
import { WHATSAPP_GROUP_URL } from '@/lib/contactLinks';
import { useAuth } from '@/hooks/useAuth';
import { buildSignInHref, sanitizeEventReturnUrl, sanitizeReturnTo } from '@/lib/authRouting';
import { ACCOUNT_HOME_PATH, isAccountPath } from '@/lib/accountPaths';
import { currentHost, hasSignedInHint, isEventSubdomain } from '@/lib/signedInHint';
import { NavV3Bar, type NavV3Profile } from '@/components/NavV3Bar';

// signinHint: www owns the session, so the subdomain Account icon goes there.
const WWW_ACCOUNT_URL = `https://www.bachatacalendar.co.uk${ACCOUNT_HOME_PATH}`;

// NO framer-motion here (perf, Pillar A): the header mounts on every page, so
// a `motion.*` import would drag the whole library into the first-load bundle.
// The emoji bob + scroll blur-fade live in index.css (.chrome-bob-sm /
// #app-header transition), reduced-motion gated by CSS media query.

const EVENT_DETAIL_RE = /^\/event\/[^/]+/i;

// homePolish: the full-screen menu sheet. Lazy and only mounted once opened, so it adds
// nothing to the every-page first load.
const MenuSheet = lazyWithRetry(() => import('@/modules/home-polish/MenuSheet'));
const MenuSheetV2 = lazyWithRetry(() => import('@/modules/home-polish/MenuSheetV2'));
// Menu v2 needs menuV2 + navV2 (not searchV5: v2 has no search box, the header keeps its own search); any other combination keeps the old sheet.
export const menuV2On = () => !!(flags.menuV2 && (flags.navV2 || flags.navV3));

const WhatsAppGlyph = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 0 0 1.51 5.26l-.999 3.648 3.978-1.207zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
  </svg>
);

const NAV_ITEMS: {
  label: string;
  emoji: string | null;
  segment?: string;
  fixedPath?: string;
  external: boolean;
  duration: number;
}[] = [
  { label: 'Tonight',    emoji: '\u{1F319}',         segment: 'tonight',       external: false, duration: 1.4 },
  { label: 'Organisers', emoji: '\u{1F3AA}',         fixedPath: '/organisers', external: false, duration: 1.6 },
  { label: 'Venues',     emoji: '\u{1F3DB}\u{FE0F}', segment: 'venues',       external: false, duration: 1.8 },
  { label: 'Community',  emoji: null,                 fixedPath: WHATSAPP_GROUP_URL,  external: true,  duration: 2.0 },
];

// navV2 computer bar: Tonight, Festivals, Venues, Community. Organisers leaves the bar (it is in the menu).
const NAV_ITEMS_V2: typeof NAV_ITEMS = [
  { label: 'Tonight',   emoji: '\u{1F319}',         segment: 'tonight',     external: false, duration: 1.4 },
  { label: 'Festivals', emoji: '\u{1F389}',         fixedPath: '/festivals', external: false, duration: 1.6 },
  { label: 'Venues',    emoji: '\u{1F3DB}\u{FE0F}', segment: 'venues',      external: false, duration: 1.8 },
  { label: 'Community', emoji: null,                 fixedPath: WHATSAPP_GROUP_URL, external: true, duration: 2.0 },
];

// navV2 phone search: a 44px icon (explicit px, the site html font-size is ~13.5px on phones).
// Its own component so useSearch() is only called when the flag is on.
const PhoneSearchButton = () => {
  const { openSearch } = useSearch();
  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Search events, venues, people"
      data-testid="header-search-phone"
      className="inline-flex md:hidden items-center justify-center w-[44px] h-[44px] rounded-md shrink-0 text-muted-foreground transition-colors hover:text-foreground hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Search className="w-5 h-5" aria-hidden="true" />
    </button>
  );
};

// Once per page load. A preload must never reload the page (hover/focus is not a click, typed input must
// survive), so it uses a bare import() and swallows failure; the tap path heals stale chunks via lazyWithRetry.
let menuSheetPreloaded = false;
const preloadMenuSheet = () => {
  if (menuSheetPreloaded) return;
  menuSheetPreloaded = true;
  (menuV2On() ? import('@/modules/home-polish/MenuSheetV2') : import('@/modules/home-polish/MenuSheet')).catch(() => {});
};

export const GlobalHeader = () => {
  // navV3 sits on top of navV2: it only swaps the PHONE row for NavV3Bar.
  const v3 = flags.navV3;
  const v2 = flags.navV2 || v3;
  const navItems = v2 ? NAV_ITEMS_V2 : NAV_ITEMS;
  const [scrolled, setScrolled] = useState(false);
  const [searching, setSearching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { citySlug } = useCity();
  const homePath = buildCityPath(citySlug);
  const { pathname, search } = useLocation();
  const isEventDetail = EVENT_DETAIL_RE.test(pathname);
  const { user, authStatus } = useAuth();
  // Organiser self-serve (Lever 2 W1): the only signed-in entry point. It opens
  // /account, which sends each person where they belong (lib/accountRouting).
  const showAccount = flags.organiserSelfServe && !!user && !searching;
  // Login launch gate step 6: the signed-out entry point. Same flag as the
  // account icon, so signing in never leads to a header with nothing in it.
  // Only on a RESOLVED absence of a user (authStatus 'ready', the AuthGuard
  // rule): not while resolving, and not when resolution failed, where a
  // signed-in reader would read "Sign in" as a dropped session. Hidden on the
  // auth pages themselves. The hash is left out, as AuthGuard does: nothing
  // scrolls to it on return.
  const here = `${pathname}${search}`;
  // signinHint (flag on only): on an event subdomain the session never exists
  // (localStorage is per origin), so a "this phone is signed in" cookie note
  // shows the Account icon (to www) instead of a false "Sign in" -- even before
  // auth resolves. Read after mount so the server HTML and hydration agree.
  const [hintAccount, setHintAccount] = useState(false);
  useEffect(() => {
    if (!flags.signinHint) return;
    setHintAccount(isEventSubdomain(currentHost()) && hasSignedInHint());
  }, []);
  const showHintAccount = flags.signinHint && flags.organiserSelfServe && hintAccount && !user && !searching;
  const showSignIn = flags.organiserSelfServe && authStatus === 'ready' && !user && !searching
    && !showHintAccount && sanitizeReturnTo(here) !== null;
  // signinHint PR2: /auth on a subdomain is forwarded to www (app/lib/eventHostForward),
  // where a relative returnTo means www's own page, not this event. So the full
  // event URL rides along, judged by the same rule Auth uses (sanitizeEventReturnUrl);
  // a host it refuses keeps today's href. Off / www: unchanged.
  const eventHere = flags.signinHint && isEventSubdomain(currentHost())
    ? sanitizeEventReturnUrl(`https://${currentHost()}${here}`)
    : null;
  const signInHref = eventHere
    ? `/auth?mode=signin&returnTo=${encodeURIComponent(eventHere)}`
    : buildSignInHref(here);
  // navV3 Profile: the same targets as the icons above (minus the search-open
  // hiding, the phone bar has no inline search). Unresolved auth = /account,
  // never a false "Sign in".
  const navV3Profile: NavV3Profile = flags.organiserSelfServe && user
    ? { kind: 'account', href: ACCOUNT_HOME_PATH, external: false }
    : flags.signinHint && flags.organiserSelfServe && hintAccount
      ? { kind: 'account', href: WWW_ACCOUNT_URL, external: true }
      : flags.organiserSelfServe && authStatus === 'ready' && sanitizeReturnTo(here) !== null
        ? { kind: 'signin', href: signInHref }
        : { kind: 'pending', href: ACCOUNT_HOME_PATH };

  useEffect(() => {
    // rAF-coalesced (perf): the cost here is `window.scrollY`, a synchronous
    // layout read, and this listener is mounted on every page. Reading it once
    // per animation frame instead of once per scroll EVENT collapses a burst of
    // events (trackpads and iOS momentum fire many per frame) into a single
    // read, and moves that read to a point in the frame where layout is already
    // clean. React's own Object.is bailout handles the repeated same-boolean
    // setScrolled calls, so no manual flip check is needed.
    let frame = 0;
    const handleScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setScrolled(window.scrollY > 50);
      });
    };
    // Seed from the CURRENT offset: a back-navigation restores scrollTop without
    // firing a scroll event, so without this the header renders its unscrolled
    // translucent style over already-scrolled content until the reader moves.
    setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    setSearching(false);
    setMenuOpen(false);
  }, [pathname]);

  const menuButton = (
    <button
      type="button"
      onClick={() => setMenuOpen(true)}
      onPointerEnter={v2 ? preloadMenuSheet : undefined}
      onFocus={v2 ? preloadMenuSheet : undefined}
      aria-label="Open menu"
      aria-haspopup="dialog"
      aria-expanded={menuOpen}
      data-testid="header-menu-button"
      className={cn('inline-flex items-center justify-center w-[44px] h-[44px] -mr-2 rounded-md shrink-0 text-foreground transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', !v2 && 'md:hidden')}
    >
      <Menu className="w-6 h-6" aria-hidden="true" />
    </button>
  );

  // The 0.3s fade between these two states is #app-header's CSS transition.
  const blur = scrolled ? 'blur(20px) saturate(180%)' : 'blur(8px) saturate(100%)';

  return (
    <header
      id="app-header"
      className={v3 ? 'fixed top-0 left-0 right-0 z-[60] border-b border-primary/10 h-[var(--app-header-h,60px)]' : 'fixed top-0 left-0 right-0 z-[60] border-b border-primary/10 h-[60px]'}
      style={{
        backgroundColor: scrolled ? 'hsl(var(--background) / 0.98)' : 'hsl(var(--background) / 0.85)',
        backdropFilter: blur,
        WebkitBackdropFilter: blur,
      }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md focus:shadow-lg focus:font-medium focus:outline-none focus:ring-2 focus:ring-primary-foreground focus:ring-offset-2"
      >
        Skip to content
      </a>

      {v3 && (
        <NavV3Bar
          homePath={homePath}
          profile={navV3Profile}
          menuOpen={menuOpen}
          onMenu={() => setMenuOpen(true)}
          onMenuPreload={preloadMenuSheet}
        />
      )}

      <nav className={v3 ? 'flex items-center gap-2 h-[58px] px-4 max-md:hidden' : 'flex items-center gap-2 h-[58px] px-4'}>
        {/* Logo / back button */}
        {!searching && (isEventDetail ? (
          <Link
            to="/"
            className="flex items-center gap-1 text-foreground no-underline -ml-1 pl-1 pr-2 py-1 rounded-md hover:bg-primary/5 transition-colors"
            aria-label="Back to all events"
          >
            <ChevronLeft className="h-5 w-5 text-primary" strokeWidth={2.4} />
            <span className="text-sm font-semibold">All events</span>
          </Link>
        ) : (
          <Link to={homePath} className={cn('flex items-center no-underline self-stretch', v2 ? 'min-w-0 shrink' : 'shrink-0')} aria-label="Bachata Calendar home">
            {/* Intrinsic 1639x192 so the aspect ratio is known pre-load (no header
                CLS). No fetchpriority="high": a 20px-tall logo must not outbid
                the real LCP content for bandwidth. */}
            <img
              src={bachataCalendarLogo}
              alt="Bachata Calendar"
              width={1639}
              height={192}
              className={v2 ? 'h-5 w-auto min-w-0 max-w-full object-contain object-left' : 'h-5 w-auto'}
              loading="eager"
              decoding="async"
            />
          </Link>
        ))}

        {/* Desktop nav links with animated emojis */}
        {!searching && (
          <div className="hidden md:flex items-center gap-0.5 ml-4">
            {navItems.map((item) => {
              const href = item.fixedPath ?? buildCityPath(citySlug, item.segment);
              const isActive = !item.external && (pathname === href || pathname.startsWith(href + '/'));

              const bobStyle = { '--bob-dur': `${item.duration}s` } as CSSProperties;
              const icon = item.emoji ? (
                <span className="chrome-bob-sm text-sm leading-none" style={bobStyle}>
                  {item.emoji}
                </span>
              ) : (
                <span className="chrome-bob-sm leading-none" style={bobStyle}>
                  <WhatsAppGlyph className="w-[14px] h-[14px] text-[#25D366]" />
                </span>
              );

              const linkClass = cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors no-underline',
                // The external Community link is the one nav item with a fallback
                // (the bottom bar), so it yields first when md widths run out.
                item.external && 'max-lg:hidden',
                isActive
                  ? 'text-primary bg-primary/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-primary/5',
              );

              if (item.external) {
                return (
                  <a key={item.label} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    {icon}
                    <span>{item.label}</span>
                  </a>
                );
              }
              return (
                <Link key={item.label} to={href} className={linkClass}>
                  {icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {flags.homePolish && !v2 && (
          <>
            <div className="flex-1" />
            {menuButton}
          </>
        )}

        {/* navV2 + searchV5 off: the phone HeaderSearch pill is itself flex-1, so only it grows there (a second flex-1 halves its width and adds a gap). */}
        <div className={v2 && flags.searchV5 ? 'flex-1' : 'hidden md:block flex-1'} />

        {/* homePolish: phone search lives in the menu sheet; desktop keeps the old header search (owner N2, 2026-11-19). */}
        {v2 && flags.searchV5 && !searching && <PhoneSearchButton />}
        <div className={(v2 ? flags.searchV5 : flags.homePolish) ? "max-md:hidden md:contents" : "contents"}>
          {flags.searchV5 ? <SearchTrigger /> : <HeaderSearch expanded={searching} onExpandedChange={setSearching} />}
        </div>

        {v2 && !searching && (
          <Link
            to="/for-organisers"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium no-underline shrink-0 text-muted-foreground hover:text-foreground hover:bg-primary/5 transition-colors"
            data-testid="header-sell-tickets"
          >
            <span className="chrome-bob-sm text-sm leading-none" style={{ '--bob-dur': '2.2s' } as CSSProperties}>{'\u{1F39F}\u{FE0F}'}</span>
            <span>Sell tickets</span>
          </Link>
        )}

        {showAccount && (
          <Link
            to={ACCOUNT_HOME_PATH}
            className={cn(
              'inline-flex items-center justify-center w-[44px] h-[44px] rounded-md shrink-0 transition-colors',
              flags.homePolish && !v2 && 'max-md:hidden',
              isAccountPath(pathname) ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground hover:bg-primary/5',
            )}
            aria-label="Your account"
            data-testid="header-account-link"
          >
            <UserRound className="w-5 h-5" aria-hidden="true" />
          </Link>
        )}

        {showHintAccount && (
          <a
            href={WWW_ACCOUNT_URL}
            className={cn(
              'inline-flex items-center justify-center w-[44px] h-[44px] rounded-md shrink-0 transition-colors text-muted-foreground hover:text-foreground hover:bg-primary/5',
              flags.homePolish && !v2 && 'max-md:hidden',
            )}
            aria-label="Your account"
            data-testid="header-account-link"
          >
            <UserRound className="w-5 h-5" aria-hidden="true" />
          </a>
        )}

        {showSignIn && (
          <Link
            to={signInHref}
            className={cn("inline-flex items-center justify-center h-[44px] min-w-[44px] px-2 sm:px-3 rounded-md shrink-0 text-sm font-semibold text-primary no-underline transition-colors hover:bg-primary/10", flags.homePolish && !v2 && "max-md:hidden")}
            data-testid="header-sign-in-link"
          >
            Sign in
          </Link>
        )}

        {v2 && menuButton}
      </nav>

      {menuOpen && (
        <Suspense fallback={null}>
          {menuV2On() ? <MenuSheetV2 onClose={() => setMenuOpen(false)} /> : <MenuSheet onClose={() => setMenuOpen(false)} />}
        </Suspense>
      )}

      {/* Decorative orange line */}
      <div className="h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
    </header>
  );
};
