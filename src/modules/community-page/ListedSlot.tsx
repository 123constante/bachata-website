// Dancers page: who is looking, and is their dancer profile finished? Decides what stands at the top of the list.
// Anything not known for certain (loading, no signal, a failed read) shows nothing, never the card.
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { supabase } from '@/integrations/supabase/client';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { PROFILE_HELP_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import {
  NO_PROFILE_CONTACT_LABEL, clearFixingFromCard, isFixingFromCard, isSavedNameTooShort, markFixingFromCard, missingProfileFields,
  type ProfileField,
} from '@/lib/profileCompletion';
import { ListedLine, NotListedCard } from './NotListedCard';

type Viewer = { kind: 'none' } | { kind: 'archived' } | { kind: 'unfinished'; missing: ProfileField[]; nameTooShort: boolean };

const NONE: Viewer = { kind: 'none' };

const answer = async (fn: string, args?: Record<string, unknown>): Promise<unknown> => {
  const { data, error } = await rpcLoose(fn, args);
  if (error) throw error;
  return data;
};

const OTHER_ROLES = ['teacher', 'dj', 'organiser'];
const hasOther = (roles: unknown): boolean => Array.isArray(roles) && roles.some((r) => OTHER_ROLES.includes(r as string));

/** Teacher, DJ or organiser: by the roles they hold, the roles they picked at sign-up, or an organiser page they run. */
const isDancerOnly = async (profileId: string): Promise<boolean> => {
  const [held, picked, home] = await Promise.all([
    answer('get_public_person_roles_v1', { p_person_id: profileId }),
    answer('my_role_intent_v1'),
    answer('organiser_home_v1'),
  ]);
  const pages = (home as { organisers?: unknown } | null)?.organisers;
  return !hasOther(held) && !hasOther((picked as { roles?: unknown } | null)?.roles) && !(Array.isArray(pages) && pages.length > 0);
};

/** profileId null = no live profile: an archived own row still answers (it is readable by its owner), no row does not. */
const fetchViewer = async (userId: string, profileId: string | null): Promise<Viewer> => {
  const { data, error } = await supabase
    .from('dancer_profiles')
    .select('first_name, based_city_id, dance_role, avatar_url, is_active, archived_at')
    .eq('id', profileId ?? userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return NONE;
  if (data.archived_at) return { kind: 'archived' };
  // Hidden by the person themselves: finishing would not list them, so the card's promise would be false.
  if (!profileId || data.is_active === false) return NONE;
  const missing = missingProfileFields(data);
  if (missing.length === 0 || !(await isDancerOnly(profileId))) return NONE;
  return { kind: 'unfinished', missing, nameTooShort: isSavedNameTooShort(data.first_name) };
};

type Listed = { id: string; firstName: string };

/** `dancers`: everyone on the page, null until it is known. `reread`: ask the server again; throws when that fails. */
export function ListedSlot({ dancers, reread }: { dancers: readonly Listed[] | null; reread: () => Promise<readonly Listed[]> }) {
  const { user } = useAuth();
  const userId = user?.id;
  const { status, profileId } = useProfileCompletion();
  const viewer = useQuery({
    queryKey: ['not-listed-viewer', userId, profileId],
    queryFn: () => fetchViewer(userId as string, profileId),
    enabled: Boolean(userId) && (status === 'incomplete' || status === 'no_profile'),
    // Never an old answer: it is read again each time the page opens.
    staleTime: 0,
    gcTime: 0,
  });

  // Back from the card with a finished profile: read the list again, and say so only if they really are in it.
  const [fresh, setFresh] = useState<string | null>(null);
  const again = useRef(reread);
  useEffect(() => { again.current = reread; });
  const known = dancers !== null;
  useEffect(() => {
    if (!known || status !== 'complete' || !userId || !profileId || !isFixingFromCard(userId)) return;
    let live = true;
    const check = async () => {
      const rows = await again.current();
      if (!live) return;
      clearFixingFromCard();
      if (rows.some((d) => d.id === profileId)) setFresh(profileId);
    };
    // A failed read says nothing; the next visit asks again.
    check().catch(() => undefined);
    return () => { live = false; };
  }, [known, status, userId, profileId]);

  if (!dancers || !userId) return null;
  const me = dancers.find((d) => d.id === profileId);
  if (me) return <ListedLine firstName={me.firstName} fresh={fresh === me.id} href={`/dancers/${me.id}`} />;
  const v = status === 'incomplete' || status === 'no_profile' ? viewer.data : undefined;
  if (v?.kind === 'archived') {
    return (
      <section className="nl-card" data-testid="listed-archived">
        <p className="nl-line">Your dancer profile is closed, so you are not on this page. Message us and we will help.</p>
        <a className="cm-btn cm-btn-or" href={dancerMessageUsUrl(PROFILE_HELP_MESSAGE)} target="_blank" rel="noopener noreferrer">{NO_PROFILE_CONTACT_LABEL}</a>
      </section>
    );
  }
  if (v?.kind === 'unfinished') {
    const onTap = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a')) markFixingFromCard(userId); };
    return (
      <div onClickCapture={onTap}>
        <NotListedCard missing={v.missing} nameTooShort={v.nameTooShort} href="/finish-profile?returnTo=%2Fdancers" />
      </div>
    );
  }
  return null;
}
