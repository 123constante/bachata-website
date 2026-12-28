// The one first-name field. It only shows things: the host owns the value, the save and the button.
import { useEffect, useId, useRef } from 'react';
import { Check } from 'lucide-react';
import { FIRST_NAME_MAX_CHARS, FIRST_NAME_MIN_LETTERS, cleanFirstName, firstNameHint, firstNameState } from './firstNameRule';
import './firstNameField.css';

export interface FirstNameFieldProps {
  value: string;
  onChange: (next: string) => void;
  /** The person tried to go on (button or the keyboard's Go key) with a name the rule refuses. */
  tried: boolean;
  /** The name stored today, when it no longer passes the rule: says why they are asked again. */
  savedName?: string | null;
  /** poster: the cream sign-up questions. site: dark public pages. raffle: the winner steps. light: the white organiser, teacher and DJ screens. */
  look?: 'poster' | 'site' | 'raffle' | 'light';
  autoFocus?: boolean;
  placeholder?: string;
  /** The words before the name once it passes: who will see it. */
  okLead?: string;
  /** The quiet line before anything is typed, when the screen's heading already says the rest. */
  quietText?: string;
  /** False when the screen's own heading already says why a saved name is asked again. */
  sayWas?: boolean;
  /** The keyboard's Next key. */
  onEnter?: () => void;
  id?: string;
}

/** From this many characters the count shows, so 40 never comes as a surprise. */
const COUNT_FROM = 30;

export function FirstNameField({ value, onChange, tried, savedName = null, look = 'site', autoFocus = false, placeholder = 'First name', okLead, quietText, sayWas = true, onEnter, id }: FirstNameFieldProps) {
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  // A saved short name is kept in the box, cursor after it: "D" becomes "Dana" without retyping.
  useEffect(() => {
    const el = input.current;
    // Asked for late (the stored name has just been read): never take the cursor out of another box.
    if (!autoFocus || !el || (document.activeElement instanceof HTMLInputElement && document.activeElement !== el)) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  const state = firstNameState(value);
  const told = firstNameHint(value, tried, okLead);
  const hint = told.tone === 'quiet' && quietText ? { ...told, text: quietText } : told;
  const length = [...cleanFirstName(value)].length;
  const letters = state.kind === 'short' ? state.letters : state.kind === 'empty' ? 0 : FIRST_NAME_MIN_LETTERS;
  const wasRefused = sayWas && !!savedName && firstNameState(savedName).kind === 'short';

  return (
    <div className="fnf" data-look={look} data-tone={hint.tone} data-testid="first-name-field">
      {wasRefused && (
        <p className="fnf-was" data-testid="first-name-was">
          Your name is saved as <b>&ldquo;{cleanFirstName(savedName as string)}&rdquo;</b>. Names now need 3 letters or more, so please type your full first name.
        </p>
      )}
      <div className="fnf-box">
        <input
          ref={input}
          id={id}
          className="fnf-input"
          type="text"
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="next"
          aria-label="First name"
          aria-invalid={hint.tone === 'error' ? true : undefined}
          aria-describedby={hintId}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onEnter ? (e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } } : undefined}
          data-testid="first-name-input"
        />
        <span className="fnf-side" aria-hidden="true">
          {state.kind === 'ok' && length < COUNT_FROM ? (
            <span className="fnf-tick"><Check strokeWidth={3} /></span>
          ) : length >= COUNT_FROM ? (
            <span className="fnf-count">{length}/{FIRST_NAME_MAX_CHARS}</span>
          ) : (
            <span className="fnf-pips">
              {Array.from({ length: FIRST_NAME_MIN_LETTERS }, (_, i) => <i key={i} data-on={i < letters ? 'true' : 'false'} />)}
            </span>
          )}
        </span>
      </div>
      <p id={hintId} className="fnf-hint" role={hint.tone === 'error' ? 'alert' : 'status'} data-testid="first-name-hint">{hint.text}</p>
    </div>
  );
}
