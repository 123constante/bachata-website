import { useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { fetchMyRoles, myRolesQueryKey, type RoleRow } from '@/modules/areas/home/rolesApi';
import { buildSignInHref } from '@/lib/authRouting';
import { showsJoinInvite } from '../facts';
import { rt } from './tokens';

export type JoinKind = 'create' | 'add' | null;

type Who = { user: { is_anonymous?: boolean | null } | null | undefined; authLoading: boolean };
type Roles = { rows: readonly RoleRow[] | undefined; failed: boolean };
/**
 * Which box (S1, J3, J4). showsJoinInvite, widened: signed out or anonymous -> "create"; signed in without
 * BOTH an active teacher and an active DJ row (my_roles_v1) -> "add". Both roles, sign-in or roles still
 * loading, or roles failed -> no box (never offers a role the person may hold).
 */
export function joinKind({ user, authLoading }: Who, { rows, failed }: Roles): JoinKind {
  if (authLoading && !user) return null;
  if (showsJoinInvite(user)) return 'create';
  if (failed || !rows) return null;
  const has = (role: 'teacher' | 'dj') => rows.some((r) => r.role === role && r.active);
  return has('teacher') && has('dj') ? null : 'add';
}

const noSubscribe = () => () => {};
const go = { minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10, fontWeight: 800, fontSize: 14, textDecoration: 'none' } as const;

const JOIN_COPY = {
  create: { ask: 'Do you dance, teach or DJ?', go: 'Create your profile' },
  add: { ask: 'Do you teach or DJ?', go: 'Add your profile' },
} as const;

/** The sign-up box under the cards. Browser only: the pages are edge-cached (B4), so the server renders nothing. */
export function JoinBox() {
  const { pathname } = useLocation();
  const { user, isLoading } = useAuth();
  const uid = user?.id;
  // false on the server and during hydration, true after: the cached HTML never carries a box.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  const signedIn = !!user && !showsJoinInvite(user);
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles, enabled: inBrowser && signedIn });
  const kind = joinKind({ user, authLoading: isLoading }, { rows: roles.data, failed: roles.isError });
  if (!inBrowser || !kind) return null;
  const copy = JOIN_COPY[kind];
  // "create" returns here after sign-up with no role pre-ticked (S13); "add" opens Your areas (J4).
  const href = kind === 'create' ? buildSignInHref(pathname, 'signup') : AREA_PATHS.areas;
  return (
    <>
      <hr style={{ border: 0, borderTop: '1px solid #22314F', margin: '4px -12px -14px', width: 'calc(100% + 24px)' }} />
      <div data-testid="join-box" style={{ margin: '0 -12px -24px', padding: '16px 0 28px', display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            width: 272, display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'center', padding: '10px 12px 12px', borderRadius: 14,
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <b style={{ fontFamily: rt.fonts.heading, fontWeight: 700, fontSize: 14, color: rt.ink }}>{copy.ask}</b>
          <Link to={href} style={{ ...go, background: rt.accent, color: rt.onAccent, fontFamily: rt.fonts.body }}>{copy.go}</Link>
        </div>
      </div>
    </>
  );
}
