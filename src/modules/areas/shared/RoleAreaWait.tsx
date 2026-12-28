// The waiting screen of the teacher and DJ area: the pale look at once, and after a while (or with no signal)
// "did not load" with Try again. Never a blank page.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import type { Role } from './look/words';
import { Skeleton, StateCard } from './look/parts';
import './look/teacherArea.css';

/** How long the loading card shows before it says the page did not load. */
export const ROLE_AREA_WAIT_MS = 8_000;

// Both sources: a page opened with no signal never gets an "offline" event, so onlineManager alone still says online.
const isOnline = () => onlineManager.isOnline() && navigator.onLine !== false;
const subscribe = (changed: () => void) => {
  const stop = onlineManager.subscribe(changed);
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    stop();
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

/** `onRetry`: ask the read again. Without it (the page's code is on its way) Try again loads the page again. */
export function RoleAreaWait({ role, onRetry }: { role: Role; onRetry?: () => void }) {
  const online = useSyncExternalStore(subscribe, isOnline, () => true);
  const [failed, setFailed] = useState(!online);
  const [turn, setTurn] = useState(0);

  // No signal says so at once; signal back starts a fresh wait.
  const [was, setWas] = useState(online);
  if (was !== online) {
    setWas(online);
    setFailed(!online);
  }
  useEffect(() => {
    const t = window.setTimeout(() => setFailed(true), ROLE_AREA_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [online, turn]);

  const again = () => {
    setFailed(false);
    setTurn((n) => n + 1);
    if (onRetry) onRetry();
    // With no signal a reload would swap this page for the browser's own error page.
    else if (isOnline()) window.location.reload();
  };

  return (
    <div className="th" data-look="pale" data-role={role} data-testid="role-area-wait" style={{ minHeight: '100dvh' }}>
      <div className="th-bar" aria-hidden="true"><div className="th-bar-in" /></div>
      <div className="th-col th-body">
        {failed
          ? <StateCard title="This page did not load" line="Check your connection, then try again." action="Try again" onAction={again} testid="role-area-wait-failed" />
          : <Skeleton rows={4} label={`Loading your ${role === 'dj' ? 'DJ' : 'teacher'} area`} />}
      </div>
    </div>
  );
}
