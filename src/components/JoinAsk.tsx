import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import * as join from '@/lib/joinAsk';
import type { AuthFunnelCall } from '@/lib/trackAuthStep';

const readDismissed = (): boolean => {
  try {
    return Date.now() - Number(window.localStorage.getItem(join.JOIN_ASK_STORAGE_KEY)) < join.JOIN_ASK_HIDE_MS;
  } catch {
    return false;
  }
};

const count = (pathname: string, outcome: 'shown' | 'ok') => {
  const type = join.entryTypeOf(pathname);
  if (type !== 'home' && type !== 'classes' && type !== 'parties' && type !== 'weekday') return;
  const call: AuthFunnelCall = { step: `join_${type}`, outcome };
  // Lazy: the counter carries the Supabase client, which listing pages do not load up front.
  void import('@/lib/trackAuthStep').then(
    (m) => m.trackAuthStep(call),
    () => undefined,
  );
};

// Signed-out visitors only. Nothing renders until auth is known, so members never see a flash.
const JoinAsk = () => {
  const { user, authStatus } = useAuth();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  const show = authStatus === 'ready' && !user && !closed && !readDismissed();

  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (!show || counted.current === pathname) return;
    counted.current = pathname;
    count(pathname, 'shown');
  }, [show, pathname]);

  if (!show) return null;

  const dismiss = () => {
    setClosed(true);
    try {
      window.localStorage.setItem(join.JOIN_ASK_STORAGE_KEY, String(Date.now()));
    } catch {
      /* storage blocked: still hidden while this page is open */
    }
  };

  return (
    <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 overflow-hidden rounded-[12px] bg-primary px-[14px] pb-[12px] pt-[14px] text-black">
      <span aria-hidden="true" className="absolute right-[44px] top-[10px] rotate-[8deg] text-[54px] leading-none">&#128131;</span>
      <button type="button" aria-label="Close" onClick={dismiss} className="absolute right-0 top-0 z-10 inline-flex h-[44px] w-[44px] items-center justify-center text-black/70">
        <X className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      <p className="relative text-[30px] font-black uppercase leading-[29px] tracking-[-0.02em]">
        Dance
        <br />
        bachata?
      </p>
      <p className="mt-[8px] text-[14px] font-semibold leading-[18px]">Get your free dancer profile. Sign up with your email.</p>
      <Link to={join.joinHref(pathname)} onClick={() => count(pathname, 'ok')} className="mt-[10px] flex h-[46px] items-center justify-between rounded-[10px] bg-black px-[16px] text-[16px] font-extrabold text-primary">
        Join free
        <ArrowRight className="h-[20px] w-[20px]" aria-hidden="true" />
      </Link>
    </div>
  );
};

export default JoinAsk;
