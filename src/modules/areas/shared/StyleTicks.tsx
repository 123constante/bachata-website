import { useState } from 'react';
import { Chip, FIELD_CLASS, GhostButton } from '@/modules/organiser/ui';
import { LIST_ITEM_MAX, LIST_MAX_ITEMS } from './fieldRegistry';
import { charLength } from './roleModel';
import { ALSO_CALLED, styleGroups, tidyStyles } from './teachingStyles';

// The teacher styles tick list. Shows only: what is ticked comes in, taps go out.

export interface StyleTicksProps {
  id: string;
  label: string;
  value: string[];
  onChange(v: string[]): void;
  disabled?: boolean;
  /** The ticks came from the dancer profile and are not saved yet. */
  fromProfile?: boolean;
  onPendingChange?(text: string): void;
}

export function StyleTicks({ id, label, value, onChange, disabled, fromProfile, onPendingChange }: StyleTicksProps) {
  const [text, setTextState] = useState('');
  const setText = (t: string) => {
    setTextState(t);
    onPendingChange?.(t);
  };
  const ticked = tidyStyles(value);
  const term = text.trim();
  const full = ticked.length >= LIST_MAX_ITEMS;
  const duplicate = term !== '' && ticked.some((v) => v.toLowerCase() === term.toLowerCase());
  const blocked = term === '' || full || duplicate || charLength(term) > LIST_ITEM_MAX;
  const add = () => {
    if (blocked) return;
    onChange([...ticked, term]);
    setText('');
  };
  const toggle = (name: string) => onChange(ticked.includes(name) ? ticked.filter((v) => v !== name) : [...ticked, name]);
  return (
    <div className="space-y-[12px]" role="group" aria-label={label}>
      {fromProfile && ticked.length > 0 && (
        <p data-testid="styles-from-profile" className="rounded-[8px] border border-[var(--line-strong)] bg-[var(--card2)] px-[12px] py-[8px] text-[14px]">
          Ticked from your dancer profile. Untick any you do not teach, then save.
        </p>
      )}
      <p className="text-[13px] text-[var(--mut)]" aria-live="polite" data-testid="styles-count">
        {ticked.length === 0 ? 'Tick everything you teach.' : `${ticked.length} ticked. Tap one again to untick it.`}
      </p>
      {styleGroups(ticked).map((g) => (
        <div key={g.name} className="space-y-[8px] border-t border-[var(--line)] pt-[12px]">
          <p className="text-[14px] font-semibold">{g.name}</p>
          <div className="flex flex-wrap gap-[8px]">
            {g.options.map((name) => {
              const on = ticked.includes(name);
              return (
                <Chip key={name} selected={on} disabled={disabled || (full && !on)} onToggle={() => toggle(name)}>
                  {ALSO_CALLED[name] ? `${name} (${ALSO_CALLED[name]})` : name}
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
      <div className="space-y-[4px] border-t border-[var(--line)] pt-[12px]">
        <p className="text-[14px] font-semibold">Add your own style</p>
        <p className="text-[13px] text-[var(--mut)]">Not on the list? It is added under Other dances.</p>
      </div>
      <div className="flex gap-[8px]">
        <input
          id={id}
          className={`${FIELD_CLASS} h-[48px] min-w-0 flex-1`}
          placeholder="Type a style name"
          aria-label="Add your own style"
          value={text}
          maxLength={LIST_ITEM_MAX}
          disabled={disabled || full}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <GhostButton block={false} size="sm" className="h-[48px] shrink-0" disabled={disabled || blocked} onClick={add} aria-label={`Add to ${label}`}>
          Add
        </GhostButton>
      </div>
      {full && <p className="text-[13px] text-[var(--mut)]">You have ticked the most this list holds ({LIST_MAX_ITEMS}).</p>}
      {duplicate && <p className="text-[13px] text-[var(--mut)]">{term} is already ticked.</p>}
    </div>
  );
}
