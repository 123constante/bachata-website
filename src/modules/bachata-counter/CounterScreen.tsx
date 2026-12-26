// The counter itself: shows what it is told. The real timing and sound live in their own files.
import { useEffect, useRef, type MouseEvent } from 'react';

type Kind = 'intro' | 'verse' | 'pre-chorus' | 'chorus' | 'mambo' | 'bridge' | 'outro';
export interface CounterView {
  songId: string; title: string; by: string; bpm: number;
  elapsed: string; length: string;
  parts: { name: string; kind: Kind; number?: number; counts: number }[];
  partIndex: number; phraseIndex: number; phrases: number;
  /** 1 to 8, or null when there is no count to show. */
  count: number | null;
  idleWord: string;
  state: 'ready' | 'loading' | 'playing';
  loop: boolean;
  message: string; problem: boolean;
  songs: { id: string; name: string; by: string; bpm: number }[];
  /** How far along the song line, 0 to 100, measured in counts (not seconds) so it meets the edges of the parts. */
  head: number;
}
export interface CounterActions {
  onPlay?: () => void; onPrev?: () => void; onNext?: () => void; onLoop?: () => void;
  onPart?: (index: number) => void; onSong?: (id: string) => void;
}

const EIGHT = 8;
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
/** After a swipe of the part buttons, leave the row where the dancer put it for this long. */
const SWIPE_HOLD_MS = 3000;
/** The widest a bar for a whole 8-count is drawn (as in the styles). */
const PHRASE_BAR_PX = 44;

/** Counts in one 8-count of a part: 8, or fewer in a shorter last one. */
const countsIn = (partCounts: number, phraseIndex: number) => Math.min(EIGHT, Math.max(0, partCounts - phraseIndex * EIGHT));

export function CounterScreen({ view: v, onPlay, onPrev, onNext, onLoop, onPart, onSong }: { view: CounterView } & CounterActions) {
  const part = v.parts[v.partIndex];
  const total = v.parts.reduce((s, p) => s + p.counts, 0);
  const label = part ? (part.number ? `${part.name} ${part.number}` : part.name) : '';
  const tap = v.count === 4 || v.count === 8;
  const one = v.count === 1;
  const kind = `part-${part?.kind ?? 'intro'}`;
  const loading = v.state === 'loading';
  const countsNow = part ? countsIn(part.counts, v.phraseIndex) : EIGHT;
  const short = countsNow > 0 && countsNow < EIGHT;
  // Nothing to count yet and nothing playing: the big circle is the invitation to start.
  const invite = v.count === null && v.state === 'ready';

  // Keep the current part's button in the middle of its row (only the row moves, never the page).
  const pillRow = useRef<HTMLDivElement>(null);
  const swipedAt = useRef(-Infinity);
  const shownSong = useRef<string | null>(null);
  useEffect(() => {
    const row = pillRow.current;
    const pill = row?.children[v.partIndex] as HTMLElement | undefined;
    // A new song starts its row afresh, whatever was swiped before.
    const first = shownSong.current !== v.songId;
    shownSong.current = v.songId;
    if (!row || !pill || (!first && performance.now() - swipedAt.current < SWIPE_HOLD_MS)) return;
    const left = pill.offsetLeft - row.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2;
    const calm = first || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: Math.max(0, left), behavior: calm ? 'auto' : 'smooth' });
  }, [v.partIndex, v.songId]);
  const swiped = () => { swipedAt.current = performance.now(); };

  // The song line is one tall touch target: a touch anywhere on it jumps to the part under the finger.
  const pickOnLine = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0 || total <= 0) return;
    const at = Math.min(0.999999, Math.max(0, (event.clientX - box.left) / box.width)) * total;
    let sum = 0;
    const index = v.parts.findIndex((p) => (sum += p.counts) > at);
    onPart?.(index < 0 ? 0 : index);
  };

  return (
    <div className="app">
      <div className="stage">
        <header className="song" role="group" aria-label="Choose a song">
          {v.songs.map((s) => (
            <button key={s.id} type="button" className="song-card" aria-pressed={s.id === v.songId}
              onClick={() => { if (s.id !== v.songId) onSong?.(s.id); }}>
              <span className="song-head">
                <span className="song-title">{s.name}</span>
                <span className="song-bpm">{s.bpm} BPM</span>
              </span>
              <span className="song-by">{s.by}</span>
            </button>
          ))}
        </header>
        <div className="focus">
          <section className="where" aria-label="Song part">
            <p className="part-line">
              <span className={`part-name ${kind}`}>{label}</span>
              <span className="loop-badge" hidden={!v.loop}>Loop</span>
            </p>
            <ol className={`phrases ${kind}`} aria-hidden="true">
              {Array.from({ length: v.phrases }, (_, i) => {
                const counts = part ? countsIn(part.counts, i) : EIGHT;
                return (
                  <li key={i} className={i === v.phraseIndex ? 'phrase is-now' : i < v.phraseIndex ? 'phrase is-done' : 'phrase'}
                    style={counts < EIGHT ? { flexGrow: counts, maxWidth: (PHRASE_BAR_PX * counts) / EIGHT } : undefined} />
                );
              })}
            </ol>
            <p className="part-phrase">{`8-count ${v.phraseIndex + 1} of ${v.phrases}${short ? ` \u00b7 ${countsNow} counts` : ''}`}</p>
          </section>
          <section className="counter" aria-label="Count">
            <div className="count-box">
              {/* A touch on the circle does the same as the play button below, which is the one keyboards and screen readers use. */}
              <div className={`count${v.count === null ? ' is-idle' : tap ? ' is-tap' : one ? ' is-one' : ''}${invite ? ' is-invite' : ''}`} onClick={loading ? undefined : onPlay}>
                {invite ? (
                  <span className="count-glyph" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="M8 4.8v14.4a1 1 0 0 0 1.53.85l11.2-7.2a1 1 0 0 0 0-1.7L9.53 3.95A1 1 0 0 0 8 4.8z" />
                    </svg>
                  </span>
                ) : (
                  <span key={v.count ?? 'idle'} className={v.state === 'playing' && v.count !== null ? 'count-number tick' : 'count-number'}>{v.count ?? '\u2013'}</span>
                )}
                <span className="count-kind">{v.count === null ? v.idleWord : tap ? 'Tap' : one ? 'One' : 'Step'}</span>
              </div>
            </div>
            <ol className="marks" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <li key={n} className={`mark${n === 1 ? ' mark-one' : n === 5 ? ' mark-five' : n === 4 || n === 8 ? ' mark-tap' : ''}${n === v.count ? ' is-now' : ''}${v.count !== null && n > countsNow ? ' is-off' : ''}`}>
                  <span>{n}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <p className={v.problem && v.message ? 'message is-problem' : 'message'} role="status" aria-live="polite">{v.message}</p>
      </div>
      <div className="deck">
        <section className="parts" aria-label="Song parts">
          <div className="map-bar" aria-hidden="true" onClick={pickOnLine}>
            <div className="map-track">
              {v.parts.map((p, i) => (
                <div key={i} className={`map-block part-${p.kind}${i === v.partIndex ? ' is-now' : ''}${v.loop && i === v.partIndex ? ' is-looped' : ''}`} style={{ flex: `0 0 ${(p.counts / total) * 100}%` }} />
              ))}
            </div>
            <div className="map-head" style={{ left: `${Math.min(100, Math.max(0, v.head))}%` }} />
          </div>
          <div className="pills" role="group" aria-label="Jump to a part" ref={pillRow} onPointerDown={swiped} onWheel={swiped} onTouchMove={swiped}>
            {v.parts.map((p, i) => (
              <button key={i} type="button" className={`pill part-${p.kind}`} aria-current={i === v.partIndex ? 'true' : undefined}
                aria-label={p.number ? `${p.name}, ${ORDINALS[p.number] ?? `number ${p.number}`} time` : undefined} onClick={() => onPart?.(i)}>
                {p.name}
                {p.number ? <span className="pill-number" aria-hidden="true">{p.number}</span> : null}
              </button>
            ))}
          </div>
        </section>
        <nav className="transport" aria-label="Song player">
          <p className="song-time">
            <span className="visually-hidden">Time </span>
            <span>{v.elapsed}</span>
            <span className="time-total">{v.length}</span>
          </p>
          <button type="button" className="bar-button" aria-label="Previous part" onClick={onPrev}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <rect x="4" y="5" width="3" height="14" rx="1" />
              <path d="M20 5.5v13a1 1 0 0 1-1.5.86L8.5 13a1.2 1.2 0 0 1 0-2l10-6.36A1 1 0 0 1 20 5.5z" />
            </svg>
          </button>
          <button type="button" className={v.state === 'playing' ? 'play-button is-playing' : loading ? 'play-button is-loading' : 'play-button'}
            aria-label={v.state === 'playing' ? 'Pause' : loading ? 'Loading the song' : 'Play'} aria-busy={loading} disabled={loading} onClick={onPlay}>
            <svg className="icon-play" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
              <path d="M8 4.8v14.4a1 1 0 0 0 1.53.85l11.2-7.2a1 1 0 0 0 0-1.7L9.53 3.95A1 1 0 0 0 8 4.8z" />
            </svg>
            <svg className="icon-pause" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
              <rect x="6" y="4" width="4.5" height="16" rx="1.2" />
              <rect x="13.5" y="4" width="4.5" height="16" rx="1.2" />
            </svg>
            <svg className="icon-loading" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
              <circle cx="12" cy="12" r="9" strokeWidth="2.8" strokeLinecap="round" strokeDasharray="38 18.5" />
            </svg>
            <svg className="icon-waiting" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
              <circle cx="5" cy="12" r="2.3" />
              <circle cx="12" cy="12" r="2.3" />
              <circle cx="19" cy="12" r="2.3" />
            </svg>
          </button>
          <button type="button" className="bar-button" aria-label="Next part" onClick={onNext}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <rect x="17" y="5" width="3" height="14" rx="1" />
              <path d="M4 5.5v13a1 1 0 0 0 1.5.86L15.5 13a1.2 1.2 0 0 0 0-2l-10-6.36A1 1 0 0 0 4 5.5z" />
            </svg>
          </button>
          <button type="button" className="loop-button" role="switch" aria-checked={v.loop} aria-label="Loop this part" onClick={onLoop}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M7 7h9.5l-2-2M17 17H7.5l2 2M4 13.5V10a3 3 0 0 1 3-3M20 10.5V14a3 3 0 0 1-3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Loop</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
