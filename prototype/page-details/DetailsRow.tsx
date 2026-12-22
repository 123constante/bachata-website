import { ChevronRight } from 'lucide-react';
import type { CardModel } from '@/modules/organiser/edit-in-place/draftModel';
import { Meter } from './Meter';

export function DetailsRow({ model, onOpen }: { model: CardModel; onOpen: () => void }) {
  if (!model.show) return null;
  const n = model.rows.length;
  return (
    <button type="button" className="pd-row" onClick={onOpen} data-testid="details-row">
      <span className="pd-row-top">
        <span className="pd-row-words">
          <b>{n === 1 ? '1 detail missing' : `${n} details missing`}</b>
          <span className="pd-row-names">{model.rows.map((r) => r.label).join(', ')}</span>
        </span>
        <ChevronRight width={22} height={22} aria-hidden="true" />
      </span>
      <Meter done={model.done} total={model.total} />
    </button>
  );
}
