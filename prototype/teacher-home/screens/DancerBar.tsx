import type { ReactNode } from 'react';
import '@/modules/dancer-app/theme/gigPoster.css';
import { SwitchButton } from './SwitchSheet';

/**
 * The dancer area's top bar, exactly as the live app draws it (owner, 2026-12-28: "do not" change it).
 * Same parts, order, classes and colours as the header in src/modules/dancer-app/shell/DancerAppShell.tsx
 * It sits OUTSIDE the drawing's .th wrapper, so no look can reach it. The only new part is the Switch
 * button (owner, 2026-12-28), which replaces the live round Switch trigger. Only shows things.
 */
export function DancerBar(p: { name: string; photo?: string; dot?: boolean; signedOut?: boolean; bell?: ReactNode; onOpen: () => void; onSiteHome: () => void }) {
  return (
    <div data-profile="dancer" data-look="poster" className="dancer-app" style={{ minHeight: 0 }} data-testid="area-bar">
      <header className="da-header" data-testid="dancer-app-header" style={{ position: 'static' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <button type="button" className="gp-site" data-testid="site-home-link" aria-label="Bachata Calendar home" onClick={p.onSiteHome} style={{ border: 0 }}>
            <svg className="gp-cal" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
            <svg className="gp-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          </button>
        </div>
        {p.signedOut ? null : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {p.bell}
            <span className="da-type-label" data-testid="dancer-app-type-label">Dancer</span>
            {/* The one new thing on this bar: the drawing's Switch button, in red outline on the cream bar. No soft look. */}
            <span className="th th-onbar" data-role="dancer"><SwitchButton current="dancer" name={p.name} photo={p.photo} dot={p.dot} onOpen={p.onOpen} /></span>
          </div>
        )}
      </header>
    </div>
  );
}
