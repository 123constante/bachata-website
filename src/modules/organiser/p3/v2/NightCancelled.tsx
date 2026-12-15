import { flags } from '@/lib/featureFlags';
import { fullDate } from '../../shared/dateWords';
import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { NightCancelArea, type CancelResult } from './CancelNight';

/**
 * The cancel night area and its ended-series rule.
 * ADR-019 (apply_aggregate_write_p5, read live): an owner's occurrence.cancel on an ended series is admin-only, so no Cancel or Bring back button is offered; the lines stay.
 */
export function NightCancelled({ ws, date, soldCount, onOpenTickets, onPutBack, busy, reason, onCancelNight, onBringBack }: {
  ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void; onPutBack?: () => void; busy?: boolean; reason?: string | null;
  onCancelNight: (reason: string) => Promise<CancelResult>; onBringBack: () => Promise<CancelResult>;
}) {
  const s = ws.series;
  const w = fullDate(date.occurrence_date).split(' ');
  const cancelWord = `Cancel ${w[0].slice(0, 3)} ${w[1]} ${(w[2] ?? '').slice(0, 3)}`;
  return (
    <NightCancelArea noButtons={flags.organiserMatchEventPage && s.lifecycle_status === 'ended'} cancelLabel={cancelWord} eventCancelled={s.lifecycle_status === 'cancelled'} nightCancelled={date.lifecycle_status === 'cancelled'}
      nightReason={reason} dateLong={fullDate(date.occurrence_date).replace(/ \d{4}$/, '')} soldCount={soldCount} busy={busy}
      oneOff={flags.organiserMatchEventPage && s.format === 'one_off'} onSeeBuyers={flags.organiserMatchEventPage && soldCount > 0 ? onOpenTickets : undefined} onPutBack={onPutBack}
      onCancelNight={onCancelNight} onBringBack={onBringBack} />
  );
}
