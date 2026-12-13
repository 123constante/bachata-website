import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { fullDate } from '../../shared/dateWords';
import { FlyerSheet } from './FlyerSheet';
import { VideoSheet } from './VideoSheet';
import { flags } from '@/lib/featureFlags';

type FlyerProps = React.ComponentProps<typeof FlyerSheet>;

/** The Video chip. Today it opens the flyer sheet (which also holds the gallery). NightBody owns the open state and save calls. */
export function NightVideo({ ws, date, flyer, gallery, dateWords, changed, open, onOpen, onClose, onFlyer, onGallery, onBoth, onBackToUsual }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void;
  flyer: string | null; gallery: string[]; dateWords: string; changed: boolean; open: boolean;
  onOpen: () => void; onClose: () => void;
  onFlyer: FlyerProps['onFlyer']; onGallery: FlyerProps['onGallery']; onBoth?: FlyerProps['onBoth']; onBackToUsual: FlyerProps['onBackToUsual'];
}) {
  return (
    <>
      <button type="button" className="nb-chip" data-testid="nb-chip-video" onClick={onOpen}>Video</button>
      {open && flags.organiserMatchEventPage && (
        <VideoSheet gallery={gallery} mode="night" dateWords={dateWords} onGallery={onGallery} onClose={onClose} />
      )}
      {open && !flags.organiserMatchEventPage && (
        <FlyerSheet seriesId={ws.series.id} flyer={flyer} gallery={gallery} mode="night" dateWords={dateWords}
          dayName={fullDate(date.occurrence_date).split(' ')[0]} changed={changed} onFlyer={onFlyer} onGallery={onGallery} onBoth={onBoth} onBackToUsual={onBackToUsual} onClose={onClose} />
      )}
    </>
  );
}
