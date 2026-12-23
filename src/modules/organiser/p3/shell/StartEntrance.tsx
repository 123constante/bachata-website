import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ADD_EVENTS_PATH } from '@/lib/accountRouting';
import { useNoPageRedirect } from '../r4/r4Notices';

/**
 * /account/p3/start while the front door is on (flags.organiserDoor). Signed out, or signed in and known to have
 * no page: the door, query kept. Everyone else keeps `children`, today's screen: a person with a page finishes it
 * here (Home's banner and the editor link to ?o=...&at=review). While the page read runs, or when it failed, that
 * screen shows its own loading and "Try again": never a guess that there is no page.
 */
export default function StartEntrance({ children }: { children: ReactNode }) {
  const { user, authStatus } = useAuth();
  const { search, hash } = useLocation();
  const { to } = useNoPageRedirect();
  const namesPage = !!new URLSearchParams(search).get('o');
  if (!namesPage && (user ? to : authStatus === 'ready')) return <Navigate to={`${ADD_EVENTS_PATH}${search}${hash}`} replace />;
  return <>{children}</>;
}
