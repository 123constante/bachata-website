import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { ladderRows, rowForStartYear, startYearForRow, yearsDancingText } from '@/lib/yearsDancing';
import './YearsLadder.css';

/**
 * Years dancing ladder (years-dancing W2, behind flags.yearsLadder at the call site).
 * Spec: docs/briefs/years-dancing/spec/ladder.md. COPY of the dancer-app edit-screen ladder (organiser code may not import the dancer-app module). Controlled: `value` is the stored START YEAR.
 * S10 re-tapping the selected row does not clear; S11 the list scrolls with the page;
 * S12 radiogroup, roving tabindex, arrow keys move + select. A stored value outside 1950..now
 * selects nothing (and is kept by the caller until another row is picked).
 */
export type YearsLadderProps = {
  value: number | null;
  onChange: (year: number) => void;
  now?: number;
  error?: string | null;
  disabled?: boolean;
  id?: string;
  /** Scroll the selected row to the middle on open. Default off; Edit sets it for ?focus=year. */
  scrollToSelected?: boolean;
  /** Omit the question + hint paragraphs (dark screens that print their own title). Default false. */
  hideLabel?: boolean;
};

export const YearsLadder = ({ value, onChange, now, error = null, disabled = false, id = 'dance_started_year', scrollToSelected = false, hideLabel = false }: YearsLadderProps) => {
  const rows = ladderRows(now);
  const selected = rowForStartYear(value, now);
  const groupRef = useRef<HTMLDivElement>(null);

  // Only when asked (?focus=year / onboarding): bring the selected row to the middle, once.
  useEffect(() => {
    if (!scrollToSelected || selected === null) return;
    groupRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView?.({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (n: number) => {
    if (disabled || n === selected) return;
    onChange(startYearForRow(n, now));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const last = rows.length - 1;
    const from = selected ?? -1;
    let to: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to = Math.min(last, from + 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to = Math.max(0, from < 0 ? 0 : from - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = last;
    if (to === null) return;
    e.preventDefault();
    pick(to);
    groupRef.current?.querySelector<HTMLElement>(`[data-n="${to}"]`)?.focus();
  };

  const text = yearsDancingText(value, now);
  const tabStop = selected ?? 0;

  return (
    <div id={id} data-testid="years-ladder">
      {hideLabel ? null : (
        <>
          <p id={`${id}-lbl`} className="yl-lbl">How long have you been dancing?</p>
          <p id={`${id}-hint`} className="yl-hint">Right side is the year you started.</p>
        </>
      )}
      <div
        ref={groupRef}
        role="radiogroup"
        aria-labelledby={hideLabel ? undefined : `${id}-lbl`}
        aria-label={hideLabel ? 'How long you have been dancing' : undefined}
        aria-describedby={hideLabel ? undefined : `${id}-hint`}
        aria-invalid={error ? true : undefined}
        aria-disabled={disabled || undefined}
        className="yl-list"
        onKeyDown={onKeyDown}
      >
        {rows.map((r) => (
          <button
            key={r.n}
            type="button"
            role="radio"
            aria-checked={r.n === selected}
            tabIndex={r.n === tabStop ? 0 : -1}
            data-n={r.n}
            disabled={disabled}
            className={r.n === selected ? 'yl-row on' : 'yl-row'}
            onClick={() => pick(r.n)}
          >
            <span>{r.label}</span>
            <i>{r.year}</i>
          </button>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" data-testid={`error-${id}`} className="yl-error">
          {error}
        </p>
      )}
      <p className="yl-shows" data-testid="years-ladder-shows">
        Your profile shows: <b>{text ?? 'nothing yet'}</b>
      </p>
    </div>
  );
};
