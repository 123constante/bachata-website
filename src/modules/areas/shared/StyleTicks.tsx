import { useState } from 'react';
import { Chip, FIELD_CLASS, GhostButton } from '@/modules/organiser/ui';
import { LIST_ITEM_MAX, LIST_MAX_ITEMS } from './fieldRegistry';
import { charLength } from './roleModel';
import { styleGroups } from './teachingStyles';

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
  const term = text.trim();
  const full = value.length >= LIST_MAX_ITEMS;
  const duplicate = term !== '' && value.some((v) => v.toLowerCase() === term.toLowerCase());
  const blocked = term === '' || full || duplicate || charLength(term) > LIST_ITEM_MAX;
  const add = () => {
    if (blocked) return;
    onChange([...value, term]);
    setText('');
  };
  const toggle = (name: string) => onChange(value.includes(name) ? value.filter((v) => v !== name) : [...value, name]);
  return (
    <div className="space-y-[12px]" role="group" aria-label={label}>
      {fromProfile && (
        <p data-testid="styles-from-profile" className="rounded-[8px] border border-[var(--line-strong)] bg-[var(--card2)] px-[12px] py-[8px] text-[14px]">
          Ticked from your dancer profile. Untick any you do not teach, then save.
        </p>
      )}
      {styleGroups(value).map((g) => (
        <div key={g.name} className="space-y-[6px]">
          <p className="text-[13px] text-[var(--mut)]">{g.name}</p>
          <div className="flex flex-wrap gap-[8px]">
            {g.options.map((name) => {
              const on = value.includes(name);
              return (
                <Chip key={name} selected={on} disabled={disabled || (full && !on)} onToggle={() => toggle(name)}>
                  {name}
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex gap-[8px]">
        <input
          id={id}
          className={`${FIELD_CLASS} h-[48px] min-w-0 flex-1`}
          placeholder="Another style"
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
