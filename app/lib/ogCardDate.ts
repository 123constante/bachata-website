import { shareDateLabel } from "@/modules/event-page/bento/EventPausedBanner";

/** The date line on an event's share card. A paused series' own date is its last PAST night, so the
 *  card says "Back on ..." or no date, the same rule as the page's share text. */
export const ogCardDateLine = (
  pauseUntil: boolean,
  lifecycleStatus: unknown,
  backOn: unknown,
  dateLine: string | null,
  now: Date = new Date(),
): string | null =>
  shareDateLabel(pauseUntil, lifecycleStatus === "paused", typeof backOn === "string" ? backOn : null, dateLine, now);
