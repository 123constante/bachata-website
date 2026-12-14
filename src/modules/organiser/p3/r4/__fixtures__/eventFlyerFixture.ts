import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import type { AboutCtx } from './eventAboutFixture';

/**
 * Data for the ev-v-flyer* cases of the event fixture page (the Flyer and photos sheet: docs/briefs/ev-venue-desc-fixtures-b-frames.md).
 * Each case starts on the Bachata Fridays night page (Fri 11 Dec), or its Every tab for ev-v-flyer-every; the taps in eventFlyerTaps.json
 * (real app controls) bring up the frame. The gallery a frame shows is seeded as the saved gallery, because a file cannot be tapped. No case reaches a network
 * (commands are answered by eventFixture.tsx's local stub).
 * Covered by data, not by an upload (the screen is the same one): ev-v-flyer-added, -photo, -video-tile and -full start with the pictures already in the gallery;
 * ev-v-flyer-empty starts with no flyer and no pictures (the app does not let the only picture be removed, so Remove cannot get there).
 * Differences (the app draws it differently; no app screen changed): the sheet says "This changes Friday 11 December only." (frame: "Fri 11 Dec");
 * the full count reads 10 pictures in the gallery plus the main one (frame: 10 pictures in all); the full frame's note "1 added. 2 did not fit: 10 is the most." needs an upload.
 * Not covered: ev-v-flyer-video-first-error. The app's add screen has no "Or paste a video link" field and no "Add the video" button (the frame's
 * ev-v-flyer-add shows them too, so that case is partly covered: the add screen with "Photos from your phone" and "Back to all pictures").
 */
export const FLYER_CASES = [
  'ev-v-flyer', 'ev-v-flyer-every', 'ev-v-flyer-main', 'ev-v-flyer-add', 'ev-v-flyer-added', 'ev-v-flyer-photo', 'ev-v-flyer-empty', 'ev-v-flyer-video-tile', 'ev-v-flyer-full',
] as const;
export type FlyerCase = (typeof FLYER_CASES)[number];
export const isFlyerCase = (c: string): c is FlyerCase => (FLYER_CASES as readonly string[]).includes(c);

const PIC = (n: number) => `https://example.invalid/fx-pic-${n}.jpg`;
const GALLERY: Partial<Record<FlyerCase, string[]>> = {
  'ev-v-flyer-added': [PIC(1)],
  'ev-v-flyer-photo': [PIC(1)],
  'ev-v-flyer-video-tile': ['https://youtu.be/abcdefghijk'],
  'ev-v-flyer-full': Array.from({ length: 10 }, (_, i) => PIC(i + 1)),
};

export const flyerStart = (c: FlyerCase, ctx: Pick<AboutCtx, 'BF'>): string => (c === 'ev-v-flyer-every' ? `${ctx.BF}?tab=every` : ctx.BF);

/** The saved flyer (the series cover) and gallery the frame starts from. */
export function seedFlyer(qc: QueryClient, c: FlyerCase, ctx: AboutCtx) {
  const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { series: Record<string, unknown> } };
  raw.series.series.default_cover_image_url = c === 'ev-v-flyer-empty' ? null : 'https://example.invalid/fx-flyer.jpg';
  raw.series.series.gallery = GALLERY[c] ?? [];
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
}
