// MOCKUP ONLY: stands in for src/components/JoinAsk. Same rule for WHEN it shows (signed out, auth known,
// not closed in the last 30 days); the look is the design picked in the switcher.
import { useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { JOIN_ASK_HIDE_MS, JOIN_ASK_STORAGE_KEY } from '@/lib/joinAsk';
import { VARIANTS } from './variants';

let current = 0;
const subs = new Set<() => void>();
export const pickVariant = (i: number) => {
  current = i;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

const readDismissed = (): boolean => {
  try {
    return Date.now() - Number(window.localStorage.getItem(JOIN_ASK_STORAGE_KEY)) < JOIN_ASK_HIDE_MS;
  } catch {
    return false;
  }
};

const JoinAsk = () => {
  const { user, authStatus } = useAuth();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  const i = useSyncExternalStore(subscribe, () => current);
  if (authStatus !== 'ready' || user || closed || readDismissed()) return null;
  const dismiss = () => {
    setClosed(true);
    try {
      window.localStorage.setItem(JOIN_ASK_STORAGE_KEY, String(Date.now()));
    } catch {
      /* storage blocked: still hidden while this page is open */
    }
  };
  const Card = VARIANTS[i][1];
  return <Card to={`/auth?mode=signup&userType=dancer&returnTo=${encodeURIComponent(pathname)}`} onClose={dismiss} />;
};

export default JoinAsk;
