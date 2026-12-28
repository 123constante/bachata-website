import type { ReactNode } from 'react';
import { SiteHomeLink } from '@/modules/dancer-app/shell/SiteHomeLink';
import { SideAvatar } from '@/components/account/profiles/SideAvatar';
import { SWITCH_TITLE, SWITCH_WORD } from '@/components/account/profiles/switchR4Model';

/**
 * The dancer area's top bar, exactly as the live app draws it (owner, 2026-12-28: "do not" change it).
 * Same parts, order, classes and colours as the header in src/modules/dancer-app/shell/DancerAppShell.tsx
 * and the Switch trigger in src/components/account/profiles/SwitchSheetV2.tsx. It sits OUTSIDE the
 * drawing's .th wrapper, so none of the drawing's styles or looks can reach it. Only shows things.
 */
export function DancerBar(p: { firstName: string; photo?: string; signedOut?: boolean; bell?: ReactNode; onOpen: () => void; onSiteHome: () => void }) {
  return (
    <div data-profile="dancer" className="dancer-app" style={{ minHeight: 0 }} data-testid="area-bar">
      <header className="da-header" data-testid="dancer-app-header" style={{ position: 'static' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <SiteHomeLink onBeforeLeave={() => { p.onSiteHome(); return false; }} />
          <span className="da-type-label" data-testid="dancer-app-type-label">Dancer</span>
        </div>
        {p.signedOut ? null : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {p.bell}
            <button type="button" aria-label={SWITCH_TITLE} aria-haspopup="dialog" data-testid="switch" onClick={p.onOpen}
              className="flex h-[44px] shrink-0 items-center gap-[8px] rounded-full pl-[6px] pr-[12px] text-[14px] font-semibold"
              style={{ border: '1px solid var(--da-border)', background: 'var(--da-surface)', color: 'var(--da-text)' }}>
              <SideAvatar side={{ kind: 'dancer', key: 'dancer', firstName: p.firstName, avatarUrl: p.photo ?? null, to: '/app' }} size={32} />
              <span data-testid="profile-switcher-label">{SWITCH_WORD}</span>
            </button>
          </div>
        )}
      </header>
    </div>
  );
}
