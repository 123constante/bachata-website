// The cancel step of "When is it?": the app's own two-step sheet (tap a reason, then confirm) in the words of one or more nights.
import { OneOffCancelSheet, type CancelResult } from './CancelNight';
import { dayLabel, listJoin, shortLabel } from './whenModel';

export function CancelReason({ dates, sold, booked, savesToo, onSeeBuyers, onClose, onCancel }: {
  dates: string[];
  /** Tickets sold on these nights. */
  sold: number;
  /** Someone has booked (tickets, going, guest list or raffle). */
  booked: boolean;
  /** This cancel also finishes a Save. */
  savesToo: boolean;
  onSeeBuyers?: () => void;
  onClose: () => void;
  onCancel: (reason: string) => Promise<CancelResult>;
}) {
  const one = dates.length === 1;
  const names = dates.map(dayLabel);
  const title = one ? `Cancel ${shortLabel(dates[0])}?`
    : dates.length > 3 ? `Cancel ${dates.length} booked nights?` : `Cancel ${listJoin(names)}?`;
  const body = one ? 'Dancers will see this date is cancelled.'
    : `${dates.length > 3 ? `${listJoin(names)}. ` : ''}Dancers will see these dates are cancelled.`;
  const yes = savesToo ? `Yes, save and cancel ${one ? 'it' : 'them'}` : one ? 'Yes, cancel it' : 'Yes, cancel them';
  return (
    <OneOffCancelSheet dateLong={shortLabel(dates[0])} soldCount={sold} onKeep={onClose} onSeeBuyers={onSeeBuyers}
      night={{ title, body, yes, booked: booked && one }} onCancel={onCancel} />
  );
}
