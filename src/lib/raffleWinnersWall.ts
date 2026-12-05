// Winners wall on /raffles (flag raffleWinnersWallPage). RPC raffle_winners_wall_v1 (admin repo) returns
// { winners: [{ winId, firstName, avatarUrl, profileSlug, nightTitle, nightDate, wonAt }], next: { beforeAt, beforeId } | null }.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { isRealDateKey, weekdayOfKey } from '@/lib/londonDate';

export const WINNERS_WALL_RPC = 'raffle_winners_wall_v1';
export const WINNERS_WALL_PAGE_SIZE = 20;

export type WallWinner = {
  winId: string;
  firstName: string;
  avatarUrl: string | null;
  profileSlug: string | null;
  nightTitle: string;
  nightDate: string;
  wonAt: string | null;
};
export type WallCursor = { beforeAt: string; beforeId: string };
export type WinnersWallPage = { winners: WallWinner[]; next: WallCursor | null };

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const idStr = (v: unknown): string | null => (typeof v === 'number' && Number.isFinite(v) ? String(v) : str(v));

/** Defensive parser: bad rows are dropped, bad shapes give an empty page. Never throws. */
export function parseWinnersWallPage(raw: unknown): WinnersWallPage {
  const empty: WinnersWallPage = { winners: [], next: null };
  if (!raw || typeof raw !== 'object') return empty;
  const o = raw as Record<string, unknown>;
  const winners: WallWinner[] = [];
  const seen = new Set<string>();
  if (Array.isArray(o.winners)) {
    for (const r of o.winners) {
      if (!r || typeof r !== 'object') continue;
      const w = r as Record<string, unknown>;
      const winId = idStr(w.winId);
      const firstName = str(w.firstName);
      const nightTitle = str(w.nightTitle);
      const nightDate = str(w.nightDate);
      if (!winId || !firstName || !nightTitle || !nightDate || !isRealDateKey(nightDate) || seen.has(winId)) continue;
      seen.add(winId);
      winners.push({ winId, firstName, avatarUrl: str(w.avatarUrl), profileSlug: str(w.profileSlug), nightTitle, nightDate, wonAt: str(w.wonAt) });
    }
  }
  let next: WallCursor | null = null;
  if (o.next && typeof o.next === 'object') {
    const n = o.next as Record<string, unknown>;
    const beforeAt = str(n.beforeAt);
    const beforeId = idStr(n.beforeId);
    if (beforeAt && beforeId) next = { beforeAt, beforeId };
  }
  return { winners, next };
}

/** Pages append; a winId already shown is dropped. */
export function flattenWinners(pages: WinnersWallPage[] | undefined): WallWinner[] {
  const seen = new Set<string>();
  const out: WallWinner[] = [];
  for (const p of pages ?? []) for (const w of p.winners) if (!seen.has(w.winId)) { seen.add(w.winId); out.push(w); }
  return out;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Fri 28 Nov" from a YYYY-MM-DD key (calendar date, no zone maths). */
export function wallDayLabel(key: string): string {
  if (!isRealDateKey(key)) return '';
  const [, m, d] = key.split('-').map(Number);
  return `${DAYS[weekdayOfKey(key)]} ${d} ${MONTHS[m - 1]}`;
}

export const wallLine3 = (w: WallWinner): string => `${w.nightTitle} · ${wallDayLabel(w.nightDate)}`;

export const WALL_TINTS = [
  { bg: 'radial-gradient(circle at 35% 30%, #FFE9BD, #FFA600 58%, #B86A00)', fg: '#2B1600' },
  { bg: 'radial-gradient(circle at 35% 30%,#E7D7FF,#8E6BD6 58%,#4B2D8F)', fg: '#fff' },
  { bg: 'radial-gradient(circle at 35% 30%,#CDEFE0,#3FA97C 58%,#1D5C42)', fg: '#fff' },
] as const;

/** Stable tint per first name. */
export function wallTint(firstName: string): (typeof WALL_TINTS)[number] {
  let h = 0;
  for (const ch of firstName.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return WALL_TINTS[h % WALL_TINTS.length];
}

export const wallLetter = (firstName: string): string => (Array.from(firstName.trim())[0] ?? '?').toUpperCase();

export const WINNERS_STRIP_SIZE = 6;

export async function fetchWinnersWallPage(cursor: WallCursor | null, limit: number = WINNERS_WALL_PAGE_SIZE): Promise<WinnersWallPage> {
  const { data, error } = await rpcLoose(WINNERS_WALL_RPC, {
    p_limit: limit,
    p_before_at: cursor?.beforeAt ?? null,
    p_before_id: cursor?.beforeId ?? null,
  });
  if (error) throw new Error(error.message);
  return parseWinnersWallPage(data);
}

export function useWinnersWall(options: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: ['raffle-winners-wall'],
    queryFn: ({ pageParam }) => fetchWinnersWallPage(pageParam),
    initialPageParam: null as WallCursor | null,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: options.enabled ?? true,
    staleTime: 60_000,
    refetchOnMount: false,
  });
}

/** Event-page strip: page 1, 6 newest. Errors resolve to no winners (strip hides, no text). */
export function useWinnersStrip() {
  return useQuery({
    queryKey: ['raffle-winners-strip'],
    queryFn: async () => (await fetchWinnersWallPage(null, WINNERS_STRIP_SIZE)).winners.slice(0, WINNERS_STRIP_SIZE),
    staleTime: 60_000,
    retry: false,
  });
}
