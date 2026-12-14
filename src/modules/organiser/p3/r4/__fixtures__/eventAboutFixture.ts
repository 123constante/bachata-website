import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';

/**
 * Data for the ev-v-* cases of the event fixture page (the Description and Video sheets: docs/briefs/ev-venue-desc-fixtures-a-frames.md).
 * Each case starts from a normal page (the Bachata Fridays night, or its "every" tab for ev-v-desc-every) and the taps in eventAboutTaps.json
 * (real app controls) bring up the frame. The AI write and tidy (edge function event-describe) and the upload (storage-sign-upload) are answered
 * by aboutFunction below: a "writing" / "tidying" case never gets its reply. Commands are answered by aboutRpc, which writes the saved gallery
 * into the cache (the chip turns to "Video done", the sheet then shows the video). No case reaches a network.
 * Differences (the app draws it differently; no app screen changed): the description sheet says "This changes Friday 11 December only." (frame: "Fri 11 Dec");
 * "instagram.com/example" without https:// or www is not counted as a link, so ev-v-desc-links says "1 link. Dancers can tap it." (frame: "2 links");
 * after a save the night page says "Saved for Friday 11 December only" with Undo (frame ev-v-desc-saved: "Live now for Fri 11 Dec.").
 * Not covered: a file cannot be tapped, so the three video frames that follow an upload (video-added, video-has, video-removed) are reached by
 * pasting a YouTube link and tapping Add instead; the screen after it is the same one.
 */
export const ABOUT_CASES = [
  'ev-v-desc', 'ev-v-desc-every', 'ev-v-desc-empty', 'ev-v-desc-writing', 'ev-v-desc-written', 'ev-v-desc-tidying', 'ev-v-desc-tidied', 'ev-v-desc-undone',
  'ev-v-desc-links', 'ev-v-desc-saved', 'ev-v-video', 'ev-v-video-instagram', 'ev-v-video-badlink', 'ev-v-video-added', 'ev-v-video-has', 'ev-v-video-removed',
] as const;
export type AboutCase = (typeof ABOUT_CASES)[number];
export const isAboutCase = (c: string): c is AboutCase => (ABOUT_CASES as readonly string[]).includes(c);

export const ABOUT_WORDS = 'Two classes, then social.';
const LINK = 'https://youtu.be/abcdefghijk';

export interface AboutCtx {
  BF: string; FRIDAYS: string[];
  workspaceOf: (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string) => unknown;
}

/** The every-week frame starts on the Every tab; the rest on the night page (Fri 11 Dec). */
export const aboutStart = (c: AboutCase, ctx: Pick<AboutCtx, 'BF'>): string => (c === 'ev-v-desc-every' ? `${ctx.BF}?tab=every` : ctx.BF);

/** Words in the description box at the start: ev-v-desc-saved starts empty (the frame shows the save of the typed words). */
export function seedAbout(qc: QueryClient, c: AboutCase, ctx: AboutCtx) {
  const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { series: Record<string, unknown> } };
  raw.series.series.default_description = c === 'ev-v-desc-saved' ? '' : ABOUT_WORDS;
  raw.series.series.gallery = [];
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
}

/** Local answer to series.upsert with a gallery: the saved gallery is written into the cache. Null for any other command. */
export function aboutRpc(fn: string, args: unknown, qc: QueryClient, ctx: AboutCtx): { data: unknown; error: null } | null {
  if (fn !== 'series_command_p5') return null;
  const cmd = (args as { p_envelope?: { command?: { payload?: { default_gallery?: string[] } } } })?.p_envelope?.command;
  const next = cmd?.payload?.default_gallery;
  if (!Array.isArray(next)) return null;
  const old = qc.getQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF));
  if (old) qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), { ...old, gallery: next });
  return { data: { ok: true, new_version: 8 }, error: null };
}

/** Local answer to an edge function call (event-describe, storage-sign-upload). A reply that never comes for the "working" frames. */
export function aboutFunction(c: AboutCase, name: string): Promise<{ data: unknown; error: null }> {
  if (name === 'event-describe') {
    if (c === 'ev-v-desc-writing' || c === 'ev-v-desc-tidying') return new Promise(() => undefined);
    return Promise.resolve({ data: { ok: true, text: ABOUT_WORDS }, error: null });
  }
  if (name === 'storage-sign-upload') return Promise.resolve({ data: { ok: true, publicUrl: 'https://example.invalid/venue-videos/fx.mp4' }, error: null });
  return new Promise(() => undefined);
}

export const ABOUT_LINK = LINK;
