// MOCKUP ONLY. The cancel step is the app's own two-step sheet (OneOffCancelSheet in v2/CancelNight.tsx):
// tap a reason from the app's list, then confirm. No typing. cancelAdditions.mjs adds what the review asks
// for (the night in the title, the booked line, Keep it) when the drawing is built; src/ is not edited.
// This file only chooses the words and the made-up reasons state.
// @ts-expect-error exported by the drawing build only (cancelAdditions.mjs)
import { OneOffCancelSheet } from '@/modules/organiser/p3/v2/CancelNight';
import { onTable } from '../../shared/rpc';
import { shortLabel } from '../../shared/dates';
import { dayLabel, listJoin } from './WhenSheet';
import { REASONS } from './data';

onTable('cancellation_reasons', () => REASONS);

const FAILED = 'That did not work. Nothing has changed.'; // the app's own words

export function CancelReason({ dates, sold, savesToo, failed, onClose, onCancel }: {
  dates: string[];
  sold: number;            // tickets sold on these nights
  savesToo: boolean;       // this cancel also finishes a Save
  failed?: boolean;        // opens on the confirm step after a failed send
  onClose: () => void;
  onCancel: (reason: string) => void;
}) {
  const one = dates.length === 1;
  const names = dates.map(dayLabel);
  const title = one ? `Cancel ${shortLabel(dates[0])}?`
    : dates.length > 3 ? `Cancel ${dates.length} booked nights?` : `Cancel ${listJoin(names)}?`;
  const body = one ? 'Dancers will see this date is cancelled.'
    : `${dates.length > 3 ? `${listJoin(names)}. ` : ''}Dancers will see these dates are cancelled.`;
  const yes = savesToo ? `Yes, save and cancel ${one ? 'it' : 'them'}` : one ? 'Yes, cancel it' : 'Yes, cancel them';
  return (
    <OneOffCancelSheet
      dateLong={shortLabel(dates[0])}
      soldCount={sold}
      onKeep={onClose}
      onSeeBuyers={() => {}}
      night={{ title, body, yes, pick: failed ? REASONS[1] : null, failed: failed ? FAILED : null }}
      onCancel={async (reason: string) => { onCancel(reason); return { ok: true, error: null }; }}
    />
  );
}
