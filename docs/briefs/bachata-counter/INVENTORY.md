# Bachata counter: inventory

T = testapp `src/main.ts`, H = testapp `index.html` (both inside `testapp.json` on the brief branch).
C = `CounterScreen.tsx`, S = `BachataCounterScreen.tsx`, M = `prototype/bachata-counter/main.tsx`, with the drawing's line numbers.
P = `src/modules/bachata-counter/counterPlayer.ts`. "Built" names where it lives now.

## Controls
| # | Item | Test app | Drawing | Built |
|---|---|---|---|---|
| 1 | [x] Pick a song | T443-471, H73-81 (a select) | C77-88 two buttons | C, P `pickSong` |
| 2 | [x] Big circle: tap plays or pauses | GAP: not touchable, H42 | C109 | C, P `togglePlay` |
| 3 | [x] Play / pause | T235-238, H88 | C165-182 | P `togglePlay` |
| 4 | [x] Previous part | T260-263, H82 | C159-164 | P `previous` |
| 5 | [x] Next part | T265-272, H105 | C183-188 | P `next` |
| 6 | [x] Loop switch | T274-282, H111 | C189-194 | P `toggleLoop` |
| 7 | [x] Part buttons, tap jumps | T134-148, T245-254 | C143-151 | P `jump` |
| 8 | [x] Swipe of the part row stays put 3 s | T162-177 | C49-62, C143 | C |
| 9 | [x] Song line, touch jumps to the part | T154-160 | C64-72, C135 | C, P `jump` |
| 10 | [x] Song list rows, pick and scroll up | GAP: none | S10-13, S31-46 | S |
| 11 | [x] "Find a bachata class in London" | GAP: none | S48-50 | S |
| 12 | [x] Link on the learn page and the classes page | GAP: none | M73-84 | LearnBachataLondon, ClassesTwoDoors |

## States and readouts
| # | Item | Test app | Drawing | Built |
|---|---|---|---|---|
| 13 | [x] Song name, artist, BPM | T122-125 | C82-85 | C |
| 14 | [x] Time and length | T301-311 | C154-158 | P `draw`; GAP fixed: length jumped once the file loaded (T307) |
| 15 | [x] Part name, numbered when repeated | T106-115, T318-330 | C38, C92 | P `load` |
| 16 | [x] Loop badge and looped block | T241-243, T277 | C93, C138 | C |
| 17 | [x] 8-count bars, short last one, "8-count n of m" | T332-354 | C95-104 | C |
| 18 | [x] Count 1 to 8, One / Step / Tap | T371-375 | C117-119 | C |
| 19 | [x] Marks 1 to 8, now and dimmed | T381-385 | C122-128 | C |
| 20 | [x] Tick on each count, off with reduced motion | T376-380, T388 | C117, counter.css | C, counter.css |
| 21 | [x] Idle word: Press play | T400 | M21 | P `draw` |
| 22 | [x] Idle word: Get ready (before the first 1) | T398 | GAP: not drawn | P `draw`, while playing |
| 23 | [x] Idle word: End | T398 | M52 | P `draw`; GAP fixed: showed 13 s early on Dardos |
| 24 | [x] Idle word: Loading | GAP: said Press play | M28 | P `draw` |
| 25 | [x] Play button: play, pause, loading, waiting dots | T183-192, H88-104 | C165-181 | C |
| 26 | [x] Song line position | T312-314, in seconds (GAP) | C17-18, C141, in counts | P `draw` |
| 27 | [x] Hidden page pauses | T407-425 | GAP: not drawn | P `onVisibility` |

## Messages
| # | Item | Test app | Drawing | Built |
|---|---|---|---|---|
| 28 | [x] Loading the song (after 300 ms) | T207-209 | M28 | P |
| 29 | [x] Song didn't load | T87, T220 | M33 | P |
| 30 | [x] Sound wouldn't start | T221 | GAP: not drawn | P |
| 31 | [x] Browser can't make sound | T201 | GAP: not drawn | P |
| 32 | [x] Looping (part) / Loop off | T281 | M65 | P |
| 33 | [x] This is the last part | T268 | M68 | P |
| 34 | [x] End of the song | T286 | M52 | P |
| 35 | [x] Paused while hidden | T423 | GAP: not drawn | P |
| 36 | [x] No sound? tip on the first play | GAP: none | M29, M64 | P |

## Saved values
| # | Item | Test app | Drawing | Built |
|---|---|---|---|---|
| 37 | [x] `bachata-counter.song` in localStorage | `song.ts` savedSong / saveSong, T74, T449 | none | `engine/song.ts`, P |

## Words
| # | Item | Test app | Drawing | Built |
|---|---|---|---|---|
| 38 | [x] h1, lead, sound tip, how-to-count | H15 (hidden h1 only) | `content.ts`, S20-28 | S |

Coverage: 38 of 38 built. Nothing from the test app or the drawing is left out.
