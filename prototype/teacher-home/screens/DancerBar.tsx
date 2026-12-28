import type { ReactNode } from 'react';
import { SiteHomeLink } from '@/modules/dancer-app/shell/SiteHomeLink';
import { SwitchButton } from './SwitchSheet';

/**
 * The dancer area's top bar, exactly as the live app draws it (owner, 2026-12-28: "do not" change it).
 * Same parts, order, classes and colours as the header in src/modules/dancer-app/shell/DancerAppShell.tsx
 * It sits OUTSIDE the drawing's .th wrapper, so no look can reach it. The only new part is the Switch
 * button (owner, 2026-12-28), which replaces the live round Switch trigger. Only shows things.
 */
export function DancerBar(p: { name: string; photo?: string; dot?: boolean; signedOut?: boolean; bell?: ReactNode; onOpen: () => void; onSiteHome: () => void }) {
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
            {/* The one new thing on this bar: the drawing's Switch button, in colours that read on the dark bar. No soft look. */}
            <span className="th th-onbar" data-role="dancer"><SwitchButton current="dancer" name={p.name} photo={p.photo} dot={p.dot} onOpen={p.onOpen} /></span>
          </div>
        )}
      </header>
    </div>
  );
}
