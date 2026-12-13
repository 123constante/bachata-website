import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { fullDate } from '../../shared/dateWords';
import { FlyerSheet } from './FlyerSheet';
import { VideoSheet, isVideoItem } from './VideoSheet';
import { flags } from '@/lib/featureFlags';

type FlyerProps = React.ComponentProps<typeof FlyerSheet>;

/** The Video chip. Today it opens the flyer sheet (which also holds the gallery). NightBody owns the open state and save calls. */
export function NightVideo({ ws, date, flyer, gallery, dateWords, changed, open, onOpen, onClose, onFlyer, onGallery, onBoth, onBackToUsual, onUsualGallery, onVideoSaved }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void;
  flyer: string | null; gallery: string[]; dateWords: string; changed: boolean; open: boolean;
  onOpen: () => void; onClose: () => void;
  /** Saves the usual (series) gallery; the video goes there unless this date has its own gallery. */
  onUsualGallery?: (next: string[], label: string) => void | Promise<unknown>;
  onVideoSaved?: (what: 'added' | 'removed') => void;
  onFlyer: FlyerProps['onFlyer']; onGallery: FlyerProps['onGallery']; onBoth?: FlyerProps['onBoth']; onBackToUsual: FlyerProps['onBackToUsual'];
}) {
  const on = flags.organiserMatchEventPage;
  const oneOff = ws.series.format === 'one_off';
  // A date with its own gallery keeps the per-date write (a usual save would not show there); a one-off has no usual.
  const ownGallery = JSON.stringify(gallery) !== JSON.stringify(ws.gallery ?? []);
  const usual = on && !oneOff && !ownGallery && !!onUsualGallery;
  const done = on && gallery.some(isVideoItem);
  return (
    <>
      <button type="button" className={done ? 'nb-chip nb-chip-done' : 'nb-chip'} data-testid="nb-chip-video" onClick={onOpen}>{done ? '\u2713 Video' : 'Video'}</button>
      {open && on && (
        <VideoSheet gallery={gallery} mode={usual ? 'usual' : oneOff ? 'oneOff' : 'night'} dateWords={dateWords}
          onGallery={usual && onUsualGallery ? onUsualGallery : onGallery} onClose={onClose}
          onSaved={usual ? (w) => { if (w === 'added') onClose(); onVideoSaved?.(w); } : undefined} />
      )}
      {open && !on && (
        <FlyerSheet seriesId={ws.series.id} flyer={flyer} gallery={gallery} mode="night" dateWords={dateWords}
          dayName={fullDate(date.occurrence_date).split(' ')[0]} changed={changed} onFlyer={onFlyer} onGallery={onGallery} onBoth={onBoth} onBackToUsual={onBackToUsual} onClose={onClose} />
      )}
    </>
  );
}
