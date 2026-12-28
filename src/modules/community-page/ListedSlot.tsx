// Dancers page: who is looking, and is their dancer profile finished? Decides what stands where "Create your free profile" is.
// Anything not known for certain (loading, no signal, a failed read) shows today's block (children), never the card.
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { supabase } from '@/integrations/supabase/client';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { PROFILE_HELP_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import {
  NO_PROFILE_CONTACT_LABEL, clearFixingFromCard, isFixingFromCard, isSavedNameTooShort, markFixingFromCard, missingProfileFields,
  type ProfileField,
} from '@/lib/profileCompletion';
import { fetchCommunityProfiles, profileRows } from './communityModel';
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

const fetchFirstName = async (profileId: string): Promise<string | null> => {
  const { data } = await supabase.from('dancer_profiles').select('first_name').eq('id', profileId).maybeSingle();
  return data?.first_name?.trim() || null;
};

export function ListedSlot({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const { status, profileId } = useProfileCompletion();
  const queryClient = useQueryClient();
  const viewer = useQuery({
    queryKey: ['not-listed-viewer', userId, profileId],
    queryFn: () => fetchViewer(userId as string, profileId),
    enabled: Boolean(userId) && (status === 'incomplete' || status === 'no_profile'),
    // Never an old answer: it is read again each time the page opens.
    staleTime: 0,
    gcTime: 0,
  });

  // Back from the card with a finished profile: read the list again, and say so only if they really are in it.
  const [listed, setListed] = useState<{ id: string; firstName: string; href: string } | null>(null);
  useEffect(() => {
    if (status !== 'complete' || !userId || !profileId || !isFixingFromCard(userId)) return;
    let live = true;
    const check = async () => {
      const rows = await queryClient.fetchQuery({ queryKey: ['community-profiles'], queryFn: fetchCommunityProfiles, staleTime: 0 });
      const me = profileRows(rows, { teacherPagesOpen: false }).find((p) => p.id === profileId);
      const firstName = me ? await fetchFirstName(profileId) : null;
      if (!live) return;
      clearFixingFromCard();
      if (me) setListed({ id: profileId, firstName: firstName ?? me.name, href: me.href });
    };
    // A failed read says nothing; the next visit asks again.
    check().catch(() => undefined);
    return () => { live = false; };
  }, [status, userId, profileId, queryClient]);

  if (status === 'complete' && listed && listed.id === profileId) return <ListedLine firstName={listed.firstName} fresh href={listed.href} />;
  const v = status === 'incomplete' || status === 'no_profile' ? viewer.data : undefined;
  if (v?.kind === 'archived') {
    return (
      <section className="nl-card" data-testid="listed-archived">
        <p className="nl-line">Your dancer profile is closed, so you are not on this page. Message us and we will help.</p>
        <a className="cm-btn cm-btn-or" href={dancerMessageUsUrl(PROFILE_HELP_MESSAGE)} target="_blank" rel="noopener noreferrer">{NO_PROFILE_CONTACT_LABEL}</a>
      </section>
    );
  }
  if (v?.kind === 'unfinished' && userId) {
    const onTap = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a')) markFixingFromCard(userId); };
    return (
      <div onClickCapture={onTap}>
        <NotListedCard missing={v.missing} nameTooShort={v.nameTooShort} href="/finish-profile?returnTo=%2Fdancers" />
      </div>
    );
  }
  return <>{children}</>;
}
