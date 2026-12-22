// The "Complete your page" card in the dashboard's light look (the owner's private tool on the public page).
import { CalendarDays, Check, Globe, Image as ImageIcon, Instagram, Text, type LucideIcon } from 'lucide-react';
import type { CardModel } from '@/modules/organiser/edit-in-place/draftModel';
import type { FieldKey } from '@/modules/organiser/edit-in-place/fieldRules';
import { Meter } from './Meter';

const ICON: Partial<Record<FieldKey, LucideIcon>> = { avatar_url: ImageIcon, founded_year: CalendarDays, instagram: Instagram, website: Globe, bio: Text };

export function PageCard({ model, onOpen }: { model: CardModel; onOpen: (field: FieldKey) => void }) {
  if (!model.rows.length) return null; // once shown, the last optional row stays until you leave
  return (
    <section aria-labelledby="eip-card-title" data-testid="eip-complete-card" className="pd-card">
      <div className="pd-head">
        <h2 id="eip-card-title">Complete your page</h2>
        <span data-testid="eip-card-progress">{model.done} of {model.total} done</span>
      </div>
      <Meter done={model.done} total={model.total} />
      <ul className="pd-list">
        {model.rows.map((r) => {
          const Icon = ICON[r.key] ?? Text;
          const verb = r.drafted ? 'Change' : 'Add';
          return (
            <li key={r.key}>
              <button type="button" className="pd-item" onClick={() => onOpen(r.key)} aria-label={`${verb} ${r.label.toLowerCase()}`}>
                <span className="pd-ico"><Icon width={20} height={20} aria-hidden="true" /></span>
                <span className="pd-words">
                  <span className="pd-label">{r.label}<small>{r.importance}</small></span>
                  <span className="pd-why">{r.reason}</span>
                </span>
                <span className="pd-act">{verb}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PageDone({ total }: { total: number }) {
  return (
    <section className="pd-card" style={{ paddingTop: 16 }}>
      <Meter done={total} total={total} />
      <p className="pd-doneline"><Check width={22} height={22} aria-hidden="true" />Your page is complete.</p>
    </section>
  );
}
