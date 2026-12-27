import { useLeftWords } from './leftMarks';
import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { flags } from '@/lib/featureFlags';
import { WhereSheet, type SheetMode } from './WhereSheet';
import { VenueFind } from './VenueFind';

/** The Venue chip and the venue sheet it opens. NightBody owns which sheet is open and the save calls. */
export function NightPlace({ venueId, dateWords, changed, mode = 'night', open, wait, onOpen, onClose, onSave, onBack }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void;
  venueId: string | null; dateWords: string; changed: boolean; /** Where the save goes: a draft's venue goes to the event. */ mode?: SheetMode; open: boolean;
  /** The date is still loading: the chip cannot be tapped yet. */
  wait?: boolean;
  onOpen: () => void; onClose: () => void;
  onSave: React.ComponentProps<typeof WhereSheet>['onSave']; onBack: React.ComponentProps<typeof WhereSheet>['onBack'];
}) {
  const left = useLeftWords('where');
  return (
    <>
      <button type="button" className="nb-chip disabled:opacity-50" disabled={wait} data-testid="nb-chip-venue" data-left={left ? 'where' : undefined} onClick={onOpen}>{left ?? 'Venue'}</button>
      {open && flags.organiserMatchEventPage && <VenueFind current={venueId} mode={mode} dateWords={dateWords} changed={changed} onSave={onSave} onBack={onBack} onClose={onClose} />}
      {open && !flags.organiserMatchEventPage && <WhereSheet current={venueId} mode={mode} dateWords={dateWords} changed={changed} onSave={onSave} onBack={onBack} onClose={onClose} />}
    </>
  );
}
