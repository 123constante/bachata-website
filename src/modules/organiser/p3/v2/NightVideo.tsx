import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { fullDate } from '../../shared/dateWords';
import { FlyerSheet } from './FlyerSheet';
import { VideoSheet, isVideoItem } from './VideoSheet';
import { flags } from '@/lib/featureFlags';

type FlyerProps = React.ComponentProps<typeof FlyerSheet>;

/** The Video chip. Today it opens the flyer sheet (which also holds the gallery). NightBody owns the open state and save calls. */
export function NightVideo({ ws, date, flyer, gallery, dateWords, changed, open, wait, onOpen, onClose, ownGallery, onFlyer, onGallery, onBoth, onBackToUsual, onUsualGallery, onVideoSaved }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void;
  flyer: string | null; gallery: string[]; dateWords: string; changed: boolean; open: boolean;
  /** The date is still loading: the chip cannot be tapped yet. After a failed read a tap is kept for Try again. */
  wait?: boolean;
  onOpen: () => void; onClose: () => void;
  /** From the LOADED date detail: true when the date's gallery override is not null; null until the detail has loaded. */
  ownGallery: boolean | null;
  /** Saves the usual (series) gallery; the video goes there unless this date has its own gallery. */
  onUsualGallery?: (next: string[], label: string) => void | Promise<unknown>;
  onVideoSaved?: (what: 'added' | 'removed') => void;
  onFlyer: FlyerProps['onFlyer']; onGallery: FlyerProps['onGallery']; onBoth?: FlyerProps['onBoth']; onBackToUsual: FlyerProps['onBackToUsual'];
}) {
  const on = flags.organiserMatchEventPage;
  // A festival is one event: its caller saves the video and pictures on the event, so it reads as a one-off does.
  const oneOff = ws.series.format === 'one_off' || ws.series.format === 'festival';
  // A date with its own gallery keeps the per-date write (a usual save would not show there); a one-off has no usual.
  // Decided from the loaded detail only: until it loads the sheet stays shut, so nothing can save to the series by mistake.
  const loaded = ownGallery !== null;
  const usual = on && loaded && !oneOff && !ownGallery && !!onUsualGallery;
  const done = on && gallery.some(isVideoItem);
  return (
    <>
      <button type="button" className={`nb-chip disabled:opacity-50${done ? ' nb-chip-done' : ''}`} disabled={wait} data-testid="nb-chip-video" onClick={onOpen}>{done ? '\u2713 Video' : 'Video'}</button>
      {open && on && loaded && (
        <VideoSheet gallery={gallery} mode={usual ? 'usual' : oneOff ? 'oneOff' : 'night'} dateWords={dateWords}
          onGallery={usual && onUsualGallery ? onUsualGallery : onGallery} onClose={onClose}
          onSaved={usual ? (w) => { if (w === 'added') onClose(); onVideoSaved?.(w); } : undefined} />
      )}
      {open && !on && (
        <FlyerSheet seriesId={ws.series.id} flyer={flyer} gallery={gallery} mode={ws.series.format === 'festival' ? 'oneOff' : 'night'} dateWords={dateWords}
          dayName={fullDate(date.occurrence_date).split(' ')[0]} changed={changed} onFlyer={onFlyer} onGallery={onGallery} onBoth={onBoth} onBackToUsual={onBackToUsual} onClose={onClose} />
      )}
    </>
  );
}
