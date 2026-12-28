// Home tap counter -> record_home_tap_v1. Each kind is sent at most once per page
// load. Same gating as src/lib/listImpressions.ts; fire and forget, errors are
// swallowed and a tap is never delayed. The database drops admin visits and bots.

import { getSupabase } from '@/integrations/supabase/getSupabase';
import { flags } from '@/lib/featureFlags';

const KINDS = [
  'open', 'map_touch', 'map_card', 'near_me', 'word_all', 'word_date', 'date_picked',
  'menu_parties', 'menu_classes', 'word_festivals', 'event_row',
] as const;

export type HomeTapKind = (typeof KINDS)[number];

export function isHomeTapKind(value: unknown): value is HomeTapKind {
  return (KINDS as readonly unknown[]).includes(value);
}

const sent = new Set<HomeTapKind>();

export function resetHomeTapsForTests(): void {
  sent.clear();
}

// The generated types do not carry this function yet, so the call is narrowed here only.
type HomeTapRpc = (
  fn: 'record_home_tap_v1',
  args: { p_kind: HomeTapKind; p_user_agent: string },
) => PromiseLike<unknown>;

export function recordHomeTap(kind: HomeTapKind): void {
  if (sent.has(kind)) return;
  if (!flags.enableEventTracking) return;
  if (typeof navigator === 'undefined' || navigator.webdriver) return;
  sent.add(kind);
  // getSupabase(), not a static client import: vendor-supabase stays out of the
  // first-load graph (puller ratchet).
  void getSupabase()
    .then((supabase) =>
      (supabase.rpc.bind(supabase) as unknown as HomeTapRpc)('record_home_tap_v1', {
        p_kind: kind,
        p_user_agent: navigator.userAgent,
      }),
    )
    .then(() => undefined, () => undefined);
}

/** One delegated click listener for every `data-home-tap` control under `root`.
 *  Unknown values are ignored. Returns the remover. */
export function listenHomeTaps(root: HTMLElement): () => void {
  const onClick = (ev: Event) => {
    const target = ev.target instanceof Element ? ev.target.closest('[data-home-tap]') : null;
    const value = target?.getAttribute('data-home-tap');
    if (isHomeTapKind(value)) recordHomeTap(value);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
