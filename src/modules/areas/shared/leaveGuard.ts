// "Discard changes?" guard (D119 #2). ONE small store: a form with unsaved edits sets `dirty`; the frame that owns the
// sheet registers `ask`. Under the production data router (app/root.tsx) the frame ALSO registers a router blocker
// (useAreaLeaveBlocker), which catches every in-app exit: browser Back/Forward, header links, switcher rows. Then links
// navigate normally and the blocker asks. The store's own asking is the fallback for MemoryRouter / BrowserRouter.
import { useEffect, useRef } from 'react';

/** How many mounted forms hold unsaved edits: a page and a part inside it may both report. */
let dirty = 0;
let ask: ((go: () => void) => void) | null = null;
let routerGuard = false;

/** Run `go` now, or after the person confirms Discard when a form holds unsaved edits. */
export function requestLeave(go: () => void): void {
  if (dirty > 0 && ask && !routerGuard) ask(go);
  else go();
}

let ownSheet: ((go: () => void) => void) | null = null;

/** A Switch row or Add: a screen with its own leave sheet asks first, else the form guard above does. */
export function requestSwitch(go: () => void): void {
  if (ownSheet) ownSheet(go);
  else requestLeave(go);
}

/**
 * A screen with its own leave sheet (the new-event screens): a Switch row or Add opens that sheet too. Kept apart from
 * `dirty`, so the screen's own Back and links behave as before. The returned `leave` goes where the person was heading,
 * else runs `fallback`. Closing the sheet any way forgets where that was.
 */
export function useOwnLeaveSheet(isDirty: boolean, showing: boolean, show: () => void) {
  const going = useRef<(() => void) | null>(null);
  const showNow = useRef(show);
  useEffect(() => { showNow.current = show; });
  useEffect(() => {
    if (!isDirty) return undefined;
    const open = (go: () => void) => { going.current = go; showNow.current(); };
    ownSheet = open;
    return () => { if (ownSheet === open) ownSheet = null; };
  }, [isDirty]);
  useEffect(() => { if (!showing) going.current = null; }, [showing]);
  return (fallback: () => void) => (going.current ?? fallback)();
}

/** Should a link stop its own navigation and ask? False when the router blocker asks instead. */
export function isLeaveDirty(): boolean {
  return dirty > 0 && ask !== null && !routerGuard;
}

/** Does a form hold unsaved edits right now? Read by the router blocker at navigation time. */
export function isFormDirty(): boolean {
  return dirty > 0;
}

/** AreaFrame says whether a router blocker is guarding (then links do not ask themselves). */
export function setRouterGuard(on: boolean): void {
  routerGuard = on;
}

/** AreaFrame registers the sheet opener for as long as it is mounted. */
export function useRegisterLeaveAsk(open: (go: () => void) => void): void {
  useEffect(() => {
    ask = open;
    return () => {
      if (ask === open) ask = null;
    };
  }, [open]);
}

/** A form reports whether it holds unsaved edits. Also warns on closing the tab while dirty. */
export function useLeaveGuard(isDirty: boolean): void {
  useEffect(() => {
    // A clean form says nothing: a page and a part inside it may both hold a guard, and the clean one must not hide the other.
    if (!isDirty) return undefined;
    dirty += 1;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Safari and older Chromium show the prompt only when returnValue is set.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      dirty -= 1;
    };
  }, [isDirty]);
}
