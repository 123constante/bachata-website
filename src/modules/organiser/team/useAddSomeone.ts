import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY } from '@/modules/organiser/shared/selfServeApi';
import { TEAM_COPY, selfServeErrorCode, teamErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { SAVE_TIMEOUT_MS, withTimeout } from '@/modules/organiser/shared/venueAdd';
import { invalidateTeam } from '@/modules/organiser/shared/teamCache';
import { addTeamMemberByProfile, searchTeamPeople } from '@/modules/organiser/shared/teamRpcApi';
import { teamIsFull } from '@/modules/organiser/shared/teamModel';
import { SEARCH_LIMIT, parsePeople, searchTerm } from '@/modules/organiser/edit-in-place/teamPickerModel';
import { inviteLink } from '@/modules/organiser/p3/r4/r4TeamR2Api';
import { useAnnounce, useDebounced } from '@/modules/organiser/ui';
import { addErrorMessage } from './teamErrors';
import { useTeamContext } from './useTeamContext';

const LINK_COPY = {
  tooMany: 'You have 10 links waiting. Wait until someone uses one or one expires.',
  linkFail: 'Could not make a link. Try again.',
} as const;

/** The invite-link failure as one plain line; null = the server refused this person (non-owner). */
function linkErrorLine(err: unknown): string | null {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? '').toLowerCase();
  if (msg.includes('too_many_open_links')) return LINK_COPY.tooMany;
  if (/not_owner|not_authori|forbidden|permission|owner_only/.test(msg)) return null;
  return LINK_COPY.linkFail;
}

interface Person { profileId: string; name: string }

/** Adding a manager: the name search, the confirmed add, and one-person invite links. Shared by both Add screens. */
export function useAddSomeone({ query, searching }: { query: string; searching: boolean }) {
  const ctx = useTeamContext();
  const { organiser, members, viewerRole } = ctx;
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [confirming, setConfirming] = useState<Person | null>(null);
  const [serverFull, setServerFull] = useState(false);
  const [message, announce] = useAnnounce();

  const term = searchTerm(useDebounced(query));
  const pageName = organiser?.name ?? '';
  const full = teamIsFull(members.length, serverFull);
  const allowed = viewerRole === 'owner' || viewerRole === 'manager';
  const memberIds = new Set(members.flatMap((m) => (m.profileId ? [m.userId, m.profileId] : [m.userId])));

  const search = useQuery({
    queryKey: ['organiser-team-search', organiser?.id, term],
    queryFn: async () => parsePeople(await searchTeamPeople(organiser!.id, term!, SEARCH_LIMIT)),
    enabled: !!organiser && allowed && searching && !!term,
  });
  const addPerson = useMutation({
    mutationFn: (p: Person) => addTeamMemberByProfile(organiser!.id, p.profileId, 'manager', null),
    onSuccess: () => {
      invalidateTeam(queryClient, organiser!.id);
      void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    },
    onError: (err) => {
      if (selfServeErrorCode(err) === 'team_full') setServerFull(true);
      setConfirming(null);
      setError(addErrorMessage(err, 'wall'));
    },
  });
  // A link works for one person, so every share or copy makes its own. Offline it fails at once, never parked.
  // The ref, not isPending, stops a double tap: isPending turns true a tick after the tap.
  const minting = useRef(false);
  // Only "Link copied" times out. A "Copy this link" line stays until the next copy that works.
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>();
  const mint = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const { token } = await withTimeout(inviteLink(organiser!.id, 'manager'), SAVE_TIMEOUT_MS);
      void invalidateTeam(queryClient, organiser!.id); // the Team list is cached: it must show the new link
      return `${window.location.origin}/invite/${token}`;
    },
    onError: (e) => { const line = linkErrorLine(e); if (line === null) setRefused(true); else setLinkError(line); },
    onSettled: () => { minting.current = false; },
  });
  const whatsapp = () => {
    if (minting.current) return;
    minting.current = true;
    setLinkError(null);
    const wa = (u: string) => `https://wa.me/?text=${encodeURIComponent(`Join me on ${pageName} on Bachata Calendar: ${u}`)}`;
    // Open the tab inside the tap: phone browsers block a window opened after an await.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    mint.mutate(undefined, {
      onSuccess: (u) => { if (tab) tab.location.href = wa(u); else window.location.href = wa(u); },
      onError: () => tab?.close(),
    });
  };
  const copy = () => {
    if (minting.current) return; // a double tap must not use up two links
    minting.current = true;
    setLinkError(null);
    mint.mutate(undefined, {
      onSuccess: async (u) => {
        let copied = true;
        try { await navigator.clipboard.writeText(u); } catch { copied = false; }
        clearTimeout(copiedTimer.current);
        announce(copied ? 'Link copied' : `Copy this link: ${u}`);
        if (copied) copiedTimer.current = setTimeout(() => announce(''), 3000);
      },
    });
  };
  const add = (onDone: (name: string) => void) => {
    if (!confirming || full || addPerson.isPending) return;
    addPerson.mutate(confirming, { onSuccess: (_r, p) => onDone(p.name) });
  };
  return {
    ctx, organiser, pageName, allowed, full, serverFull, error, linkError, refused, message, confirming,
    /** The people found, those already on the team left out; undefined = nothing searched or not in yet. */
    results: term ? search.data?.filter((p) => !memberIds.has(p.profileId)) : undefined,
    searched: !!term,
    fetching: search.isFetching,
    searchError: !term || !search.isError ? null : teamErrorMessage(search.error) === TEAM_COPY.lookup_cap ? TEAM_COPY.lookup_cap : 'We could not search just now.',
    searchAgain: () => void search.refetch(),
    /** Ask before adding (null = close the question). Nothing is written until `add`. */
    confirm: (p: Person | null) => { if (p && !serverFull) setError(null); setConfirming(p); },
    add, adding: addPerson.isPending,
    whatsapp, copy, minting: mint.isPending,
  };
}
