import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import * as join from '@/lib/joinAsk';

const readDismissed = (): boolean => {
  try {
    return Date.now() - Number(window.localStorage.getItem(join.JOIN_ASK_STORAGE_KEY)) < join.JOIN_ASK_HIDE_MS;
  } catch {
    return false;
  }
};

// Signed-out visitors only. Nothing renders until auth is known, so members never see a flash.
const JoinAsk = () => {
  const { user, authStatus } = useAuth();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  const show = authStatus === 'ready' && !user && !closed && !readDismissed();
  const bar = join.JOIN_ASK_LOOK === 'bar';

  // The fixed bar must not cover the end of the page.
  useEffect(() => {
    if (!show || !bar) return;
    document.body.style.paddingBottom = '76px';
    return () => {
      document.body.style.paddingBottom = '';
    };
  }, [show, bar]);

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
    <div
      role="region"
      aria-label="Join"
      data-testid="join-ask"
      className={
        bar
          ? 'fixed inset-x-0 bottom-0 z-40 border-t border-primary/40 bg-[#0b0b0b] pb-[env(safe-area-inset-bottom)] text-white'
          : 'mx-4 my-3 rounded-[12px] border border-primary/50 bg-[#0b0b0b] text-white'
      }
    >
      <div className="mx-auto flex max-w-2xl items-center gap-[10px] py-[10px] pl-[14px] pr-[4px]">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-[18px]">{join.JOIN_ASK_TITLE}</p>
          <p className="text-[12px] leading-[16px] text-white/70">{join.JOIN_ASK_TEXT}</p>
        </div>
        <Link
          to={`/auth?mode=signup&userType=dancer&returnTo=${encodeURIComponent(pathname)}`}
          className="inline-flex h-[44px] shrink-0 items-center rounded-[8px] bg-primary px-[14px] text-[14px] font-bold text-primary-foreground"
        >
          {join.JOIN_ASK_CTA}
        </Link>
        <button type="button" aria-label="Close" onClick={dismiss} className="inline-flex h-[44px] w-[40px] shrink-0 items-center justify-center text-white/70">
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default JoinAsk;
