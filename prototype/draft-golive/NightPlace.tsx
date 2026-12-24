import { useLeftWords } from './leftMarks';
import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { flags } from '@/lib/featureFlags';
import { WhereSheet } from './WhereSheet';
import { VenueFind } from './VenueFind';

/** The Venue chip and the venue sheet it opens. NightBody owns which sheet is open and the save calls. */
export function NightPlace({ venueId, dateWords, changed, open, onOpen, onClose, onSave, onBack }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void;
  venueId: string | null; dateWords: string; changed: boolean; open: boolean;
  onOpen: () => void; onClose: () => void;
  onSave: React.ComponentProps<typeof WhereSheet>['onSave']; onBack: React.ComponentProps<typeof WhereSheet>['onBack'];
}) {
  const left = useLeftWords('where');
  return (
    <>
      <button type="button" className="nb-chip" data-testid="nb-chip-venue" data-left={left ? 'where' : undefined} onClick={onOpen}>{left ?? 'Venue'}</button>
      {open && flags.organiserMatchEventPage && <VenueFind current={venueId} mode="night" dateWords={dateWords} changed={changed} onSave={onSave} onBack={onBack} onClose={onClose} />}
      {open && !flags.organiserMatchEventPage && <WhereSheet current={venueId} mode="night" dateWords={dateWords} changed={changed} onSave={onSave} onBack={onBack} onClose={onClose} />}
    </>
  );
}
