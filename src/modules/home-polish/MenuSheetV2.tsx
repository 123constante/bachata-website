// Menu sheet v2 (nav v2 mockup): phone = bottom sheet with a 3-column Explore grid, md+ = side panel.
// Rows come from menuRows() unchanged (one mapping). No search bar, footer, chevrons or bobbing here.
// a11y: role=dialog + aria-modal, focus moves in and is trapped, Escape closes, focus returns to the
// menu button on close only if the page did not change. Portalled to <body>.

import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useCity } from '@/contexts/CityContext';
import { buildCityPath } from '@/lib/cityPath';
import { buildSignInHref } from '@/lib/authRouting';
import { ACCOUNT_HOME_PATH, ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { WHATSAPP_GROUP_URL } from '@/lib/contactLinks';
import { fetchOrganiserHome, organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { menuRows, type MenuRole, type MenuRow } from './menuModel';

const CSS = `
.msv2-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.6);border:0;padding:0;z-index:80;cursor:default}
.msv2-sheet{position:fixed;left:0;right:0;bottom:0;max-height:88%;overflow-y:auto;background:#111;border-radius:20px 20px 0 0;z-index:81;padding:14px 12px 22px;display:flex;flex-direction:column;gap:10px;color:#f6f3ee}
.msv2-handle{width:40px;height:4px;border-radius:4px;background:#444;margin:0 auto 4px;flex-shrink:0}
.msv2-wide{display:flex;gap:8px;flex-wrap:wrap}
.msv2-h{margin:0;font:700 12px inherit;font-family:inherit;color:#888;text-transform:uppercase;letter-spacing:.06em}
.msv2-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.msv2-row{background:#1c1c1c;border:0;color:#f6f3ee;border-radius:12px;padding:10px 4px;font:600 13px inherit;font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:2px;min-height:64px;text-align:center;text-decoration:none;box-sizing:border-box}
.msv2-row:focus-visible{outline:2px solid #ffa600;outline-offset:2px}
.msv2-emoji{font-size:20px;line-height:1.2}
.msv2-wide .msv2-row{flex:1 1 120px;flex-direction:row;justify-content:center;min-height:48px}
.msv2-wide .msv2-row.msv2-amber{background:#ffa600;color:#1a1200}
@media (prefers-reduced-motion:no-preference){.msv2-sheet{animation:msv2up .22s ease-out}}
@keyframes msv2up{from{transform:translateY(30%)}to{transform:none}}
@media (min-width:768px){
.msv2-backdrop{background:rgba(0,0,0,.35)}
.msv2-sheet{right:16px;top:70px;bottom:auto;left:auto;width:380px;border-radius:16px;border:1px solid #2a2a2a;animation:none}
.msv2-handle{display:none}
}
`;

function Row({ row, amber, onNavigate }: { row: MenuRow; amber?: boolean; onNavigate: () => void }) {
  const cls = `msv2-row${amber ? ' msv2-amber' : ''}`;
  const inner = (
    <>
      <span className="msv2-emoji" aria-hidden="true">{row.emoji}</span>
      <span>{row.label}</span>
    </>
  );
  if (row.external) {
    return (
      <a href={row.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={cls} data-testid={`menu-row-${row.id}`}>
        {inner}
      </a>
    );
  }
  return (
    <Link to={row.href} onClick={onNavigate} className={cls} data-testid={`menu-row-${row.id}`}>
      {inner}
    </Link>
  );
}

export default function MenuSheetV2({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const opener = useRef<Element | null>(typeof document !== 'undefined' ? document.activeElement : null);
  const { user, authStatus } = useAuth();
  const { citySlug } = useCity();
  const { pathname, search } = useLocation();
  const openedPath = useRef(pathname);
  const signedIn = !!user && !user.is_anonymous;
  const home = useQuery({ queryKey: organiserHomeQueryKey(user?.id), queryFn: fetchOrganiserHome, enabled: signedIn, staleTime: 5 * 60_000 });
  const role: MenuRole = !signedIn ? 'signedOut' : (home.data?.organisers?.length ?? 0) > 0 ? 'organiser' : 'signedIn';
  const p3 = ORGANISER_AREA_HOME_PATH === '/account/p3';
  const { account, browse } = menuRows({
    role,
    signInHref: buildSignInHref(`${pathname}${search}`),
    venuesHref: buildCityPath(citySlug, 'venues'),
    communityHref: WHATSAPP_GROUP_URL,
    accountHref: ACCOUNT_HOME_PATH,
    organiserHomeHref: ORGANISER_AREA_HOME_PATH,
    sellTicketsHref: p3 ? `${ORGANISER_AREA_HOME_PATH}/events` : ORGANISER_AREA_HOME_PATH,
  });
  // Auth still resolving: no Sign in row yet.
  const accountRows = authStatus === 'ready' || signedIn ? account : [];

  // Scroll lock; focus back to the menu button only when the page did not change.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const back = opener.current;
    const openedOn = window.location.pathname;
    return () => {
      document.body.style.overflow = prev;
      if (back instanceof HTMLElement && window.location.pathname === openedOn) back.focus();
    };
  }, []);

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('a[href],button')?.focus();
  }, []);

  // Route change closes the sheet.
  useEffect(() => {
    if (pathname !== openedPath.current) onClose();
  }, [pathname, onClose]);

  // Escape also works when focus sits on body.
  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !panelRef.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    const f = panelRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])');
    if (f.length === 0) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const wrap: CSSProperties = { position: 'fixed', inset: 0 };
  return createPortal(
    <div style={wrap} data-testid="menu-sheet-v2-root" onKeyDown={onKeyDown}>
      <style>{CSS}</style>
      <button type="button" className="msv2-backdrop" aria-label="Close menu" onClick={onClose} data-testid="menu-backdrop" />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Menu" className="msv2-sheet" data-testid="menu-sheet">
        <div className="msv2-handle" aria-hidden="true" />
        {accountRows.length > 0 && (
          <nav aria-label="Your account" className="msv2-wide">
            {accountRows.map((r, i) => (
              <Row key={r.id} row={r} amber={i === 0} onNavigate={onClose} />
            ))}
          </nav>
        )}
        <h2 className="msv2-h">Explore</h2>
        <nav aria-label="Explore" className="msv2-grid">
          {browse.map((r) => (
            <Row key={r.id} row={r} onNavigate={onClose} />
          ))}
        </nav>
      </div>
    </div>,
    document.body,
  );
}
