// The search bar of the phone Explore screen, with typed examples and a light round the border.
// Shows only: every value and action comes in as a prop. This file moves into src/components/search.
import { useEffect, useRef, useState, type InputHTMLAttributes, type Ref } from 'react';
import { Loader2, Search, X } from 'lucide-react';

const PLAIN = 'Search events, venues, people...';
const EXAMPLES = [
  'Search \u201cKizomba\u201d\u2026',
  'Search a teacher\u2026',
  'Search a venue\u2026',
  'Search \u201cBachata Sensual\u201d\u2026',
];
const TYPE_MS = 75;
const DELETE_MS = 35;
const HOLD_MS = 1400;
const GAP_MS = 300;

const CSS = `
@property --asb-a{syntax:"<angle>";inherits:false;initial-value:0deg}
.asb-light{position:absolute;inset:-1px;border-radius:999px;padding:3px;pointer-events:none;opacity:0;
background:conic-gradient(from var(--asb-a),transparent 0 60%,#ffa800 82%,#fff3d0 90%,transparent 100%);
-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;
animation:asb-lap 1.5s linear 2}
@keyframes asb-lap{from{--asb-a:0deg;opacity:1}to{--asb-a:360deg;opacity:1}}
.asb-arrive{animation:asb-settle .4s ease 3s both}
@keyframes asb-settle{from{border-color:transparent}to{border-color:#ffa800}}
@media (prefers-reduced-motion:reduce){.asb-light{display:none}.asb-arrive{animation:none}}
`;

function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduce, setReduce] = useState(() => !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReduce(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduce;
}

export interface AttentionSearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'value' | 'className'> {
  value: string;
  inputRef?: Ref<HTMLInputElement>;
  loading?: boolean;
  onClear: () => void;
  /** True once the light has run (or the bar was tapped) for this opening of the screen. */
  lightDone: boolean;
  onLightDone: () => void;
}

export function AttentionSearchInput({ value, inputRef, loading, onClear, lightDone, onLightDone, onFocus, onBlur, ...input }: AttentionSearchInputProps) {
  const [focused, setFocused] = useState(false);
  const reduce = useReducedMotion();
  const own = useRef<HTMLInputElement | null>(null);
  const idle = !focused && !value;

  // The placeholder is written straight to the input, so a typed letter re-renders nothing.
  useEffect(() => {
    const el = own.current;
    if (!el) return;
    el.placeholder = PLAIN;
    if (!idle || reduce) return;
    let word = 0;
    let n = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const text = EXAMPLES[word];
      n += deleting ? -1 : 1;
      el.placeholder = text.slice(0, n);
      let wait = deleting ? DELETE_MS : TYPE_MS;
      if (!deleting && n === text.length) { deleting = true; wait = HOLD_MS; }
      else if (deleting && n === 0) { deleting = false; word = (word + 1) % EXAMPLES.length; wait = GAP_MS; }
      timer = setTimeout(step, wait);
    };
    step();
    return () => { clearTimeout(timer); el.placeholder = PLAIN; };
  }, [idle, reduce]);

  const setRefs = (el: HTMLInputElement | null) => {
    own.current = el;
    if (typeof inputRef === 'function') inputRef(el);
    else if (inputRef) (inputRef as { current: HTMLInputElement | null }).current = el;
  };

  const running = !lightDone && !focused && !reduce;

  return (
    <div className="relative min-w-0 flex-1">
      <style>{CSS}</style>
      <div className={`flex h-[40px] min-w-0 items-center gap-[8px] rounded-full border-2 bg-[#2a323e] pl-[13px] pr-[7px] border-[#ffa800] ${running ? 'asb-arrive' : ''}`}>
        <Search className="h-[17px] w-[17px] shrink-0 text-[#ffa800]" aria-hidden="true" />
        <input
          {...input}
          ref={setRefs}
          value={value}
          onFocus={(e) => { setFocused(true); onLightDone(); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-[#f5f0fa] caret-[#ffa800] outline-none placeholder:text-[#b4bbc6]"
        />
        {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#ffa800]" aria-hidden="true" /> : null}
        {value ? (
          <button type="button" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={onClear} aria-label="Clear search" className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full">
            <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-[#ffffff2a]"><X className="h-[11px] w-[11px]" /></span>
          </button>
        ) : null}
      </div>
      {running ? <span aria-hidden="true" className="asb-light" onAnimationEnd={onLightDone} /> : null}
    </div>
  );
}
