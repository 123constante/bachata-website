import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { finishProfileHref } from '@/lib/profileCompletion';
import { OFFLINE_LINE, openFinishProfile } from '@/lib/finishProfileChunk';
import { joinPartyDate, leavePartyDate } from './dancerAppSeam';
import { fetchMeetCity, fetchTonightMeet, type TonightMeet } from './meetApi';
import { clearTonightTap, readTonightTap, writeTonightTap, type TonightTap } from './tonightTap';

export const FULL_WORDS = 'This chat is full right now.';
export const PAUSED_WORDS = 'Party chat is paused for a little while. Try again later.';
const JOIN_FAILED = "Couldn't join. Try again.";
const LEAVE_FAILED = "Couldn't leave. Try again.";
const SAID_BY_BOX = ['full', 'paused'];

// One join or leave at a time on this tab, whatever is mounted: a double tap and a remembered tap send one.
let sending = false;

/** The city, tonight's chat and partner counts, and the join / leave / remembered-tap actions. `hold`: the sign-in box
 *  is still open and finishes first (it leaves the page itself). */
export const useTonightMeet = (citySlug: string, todayKey: string, returnTo: string, onSignIn: (why: 'meet' | 'partner') => void, onPartnerReturn: () => void, hold: boolean) => {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user && !user.is_anonymous ? user.id : null;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<'join' | 'leave' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const city = useQuery({ queryKey: ['tonight-meet-city', citySlug], queryFn: () => fetchMeetCity(citySlug), staleTime: 60 * 60_000 });
  const cityId = city.data?.id ?? null;
  const meet = useQuery({
    queryKey: ['tonight-meet', cityId, userId, todayKey],
    queryFn: () => fetchTonightMeet(cityId as string),
    enabled: cityId !== null && !authLoading,
    staleTime: 30_000,
  });
  const data = meet.data;
  const { refetch } = meet;

  const finishProfile = useCallback(async (tap: Omit<TonightTap, 'at'>) => {
    writeTonightTap(tap);
    if (!(await openFinishProfile(navigate, finishProfileHref(returnTo)))) setError(OFFLINE_LINE);
  }, [navigate, returnTo]);

  /** `auto`: the remembered tap; it never sends anyone away again and a passed date only shows the button. */
  const send = useCallback(async (tap: Pick<TonightTap, 'cityId' | 'date'>, wasOpen: boolean, auto: boolean) => {
    if (sending || !userId) return;
    sending = true;
    setBusy('join');
    setError(null);
    try {
      const r = await joinPartyDate(tap.cityId, tap.date);
      if (r.error === 'no_dancer_profile') {
        if (!auto) await finishProfile({ kind: 'join', cityId: tap.cityId, date: tap.date, userId });
        return;
      }
      if (r.error === 'not_signed_in') {
        if (!auto) onSignIn('meet');
        return;
      }
      // No answer keeps a remembered tap for the next visit; any answer ends it.
      if (r.error !== 'call_failed') clearTonightTap();
      if (!r.ok && !SAID_BY_BOX.includes(r.error ?? '') && !(auto && r.error === 'not_today')) setError(JOIN_FAILED);
      if (r.error === 'call_failed') return;
      const fresh = await refetch();
      if (r.ok && fresh.isError) {
        // Joined, but the re-read failed: never offer Join again.
        qc.setQueriesData<TonightMeet | undefined>({ queryKey: ['tonight-meet', tap.cityId, userId] }, (m) => m && { ...m, joined: m.joined + 1, mine: { ...m.mine, state: 'joined' } });
        return;
      }
      const mine = fresh.data?.mine;
      if (r.ok && wasOpen && mine?.state === 'open' && mine.chatId && !mine.otherCity) navigate(`/app/party-chat/${mine.chatId}`);
    } finally {
      sending = false;
      setBusy(null);
    }
  }, [userId, finishProfile, onSignIn, refetch, navigate, qc]);

  const join = () => {
    if (!data || !cityId) return;
    if (!userId) return onSignIn('meet');
    void send({ cityId, date: data.date }, data.chatOpen, false);
  };

  const leave = async () => {
    if (sending || !data) return;
    sending = true;
    setBusy('leave');
    setError(null);
    clearTonightTap();
    try {
      const r = await leavePartyDate(data.date);
      // chat_open: the 7th dancer joined meanwhile; the fresh read shows the open chat.
      if (!r.ok && r.error !== 'chat_open') setError(LEAVE_FAILED);
      if (r.error !== 'call_failed') await refetch();
    } finally {
      sending = false;
      setBusy(null);
    }
  };

  // The remembered tap runs once per visit, after the server has said where this person stands.
  const tried = useRef<string | null>(null);
  useEffect(() => {
    if (hold || !userId || !data || meet.isFetching || tried.current === userId) return;
    tried.current = userId;
    const tap = readTonightTap(userId);
    if (!tap) return;
    if (tap.kind === 'partner') {
      clearTonightTap();
      if (data.partner.meLooking) onPartnerReturn();
    } else if (data.mine.state !== 'none' || data.mine.otherCity || data.paused || data.full) clearTonightTap();
    else queueMicrotask(() => void send(tap, data.chatOpen, true));
  }, [hold, userId, data, meet.isFetching, send, onPartnerReturn]);

  return {
    userId, city: city.data ?? null, meet: data ?? null, busy, error,
    failed: !data && (city.isError || meet.isError || city.fetchStatus === 'paused' || meet.fetchStatus === 'paused'),
    offline: city.fetchStatus === 'paused' || meet.fetchStatus === 'paused',
    retry: () => void (cityId ? refetch() : city.refetch()),
    refresh: () => qc.invalidateQueries({ queryKey: ['tonight-meet'] }),
    join, leave: () => void leave(), finishProfile,
  };
};
