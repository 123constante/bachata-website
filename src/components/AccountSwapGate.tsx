// Several emails C1a: screens 15 (opening) and 16 (failed) of the sign-in
// swap. Mounted once in AppShell, only when flags.severalEmails is ON.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { forgetSettledSwaps, getSwapState, registerSwapSignOut, setSwapPhase, settleAccountSwap, subscribeSwapState, type SwapState } from '@/lib/accountSwap';

const shell: CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 2147483000,
  background: '#0f0d0b', color: '#f6f1e7',
  fontFamily: "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",
  lineHeight: 1.4, display: 'flex', flexDirection: 'column', justifyContent: 'center',
  gap: '12px', padding: '24px', boxSizing: 'border-box', textAlign: 'center',
};
const title: CSSProperties = { margin: 0, fontSize: '28px', fontWeight: 800 };
const button: CSSProperties = {
  width: '100%', minHeight: '44px', borderRadius: '12px', padding: '0 16px',
  font: "600 14px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",
  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

export function AccountSwapGate() {
  const navigate = useNavigate();
  const [state, setState] = useState<SwapState>(getSwapState);

  useEffect(() => subscribeSwapState(setState), []);

  // Latest signOut: the listener below is set up once, before the session exists.
  const { signOut } = useAuth();
  const signOutRef = useRef(signOut);
  useEffect(() => { signOutRef.current = signOut; }, [signOut]);
  // Sign-in steps that wait for the swap (sessionAfterSwap) sign out the same way.
  useEffect(() => registerSwapSignOut(() => signOutRef.current()), []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Signed out: the next sign-in (maybe the second email again, maybe newly joined) is asked again.
      if (event === 'SIGNED_OUT') forgetSettledSwaps();
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        // Never call supabase inside this callback (supabase-js deadlocks): defer.
        setTimeout(() => { void settleAccountSwap(session, () => signOutRef.current()); }, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (state.phase === 'idle') return null;

  if (state.phase === 'opening') {
    return (
      <div role="status" aria-live="polite" style={shell} data-testid="account-swap-opening">
        <div style={title}>Opening your account&hellip;</div>
        <p style={{ margin: 0, fontSize: '13px', color: '#a39a8b' }}>
          You signed in with {state.maskedEmail}. It belongs to your account.
        </p>
        <div style={{ width: '120px', height: '8px', borderRadius: '12px', background: '#231f19', margin: '0 auto' }} />
      </div>
    );
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="account-swap-failed-title" style={shell} data-testid="account-swap-failed">
      <h1 id="account-swap-failed-title" style={title}>We couldn&rsquo;t open your account</h1>
      <p style={{ margin: 0, fontSize: '15px' }}>You are not signed in, and nothing changed.</p>
      <button
        type="button"
        style={{ ...button, border: 'none', background: '#f6f1e7', color: '#15120e' }}
        onClick={() => { setSwapPhase('idle'); navigate('/auth?mode=signin'); }}
      >
        Try again
      </button>
      <button
        type="button"
        style={{ ...button, border: '1px solid #2e2922', background: 'transparent', color: '#f6f1e7' }}
        onClick={() => { setSwapPhase('idle'); navigate('/'); }}
      >
        Back to the site
      </button>
    </div>
  );
}
