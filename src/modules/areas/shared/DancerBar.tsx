// The dancer area's cream bar on a screen outside the dancer shell (/account/areas reached from the dancer area):
// same parts, order and classes as the header in DancerAppShell, with the drawn Switch button.
import { useEffect, type ReactNode } from 'react';
import { GIG_POSTER_ENABLED, loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import { GuardedLink } from './GuardedLink';

export function DancerBar({ bell, switcher }: { bell: ReactNode; switcher: ReactNode }) {
  useEffect(() => { if (GIG_POSTER_ENABLED) loadGigPosterFonts(); }, []);
  return (
    <div data-profile="dancer" data-look={GIG_POSTER_ENABLED ? 'poster' : undefined} className="dancer-app" style={{ minHeight: 0 }} data-testid="area-bar">
      <header className="da-header" style={{ position: 'static' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <GuardedLink to="/" className="gp-site" data-testid="site-home-link" aria-label="Bachata Calendar home">
            <svg className="gp-cal" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
            <svg className="gp-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          </GuardedLink>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {bell}
          <span className="da-type-label">Dancer</span>
          {switcher}
        </div>
      </header>
    </div>
  );
}
