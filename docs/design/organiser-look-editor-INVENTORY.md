# Organiser look: Editor v2 inventory (group 4, part C)

Brief: docs/briefs/organiser-look-editor.md. Look-only re-skin under flag `organiserLookNight` (default off). Every rule below is in `src/modules/organiser/p3/v2/v2.css` lines 109-287; the new look overrides it from `look.css` with the extra class `ev2-look` (higher specificity, no `!important`, v2.css untouched).

Tokens: muted text #5f5248; title 28px/700 lh 1.15; primary bg #f0703a text #1d0a03 radius 15px 17px/600 min-h 52px; secondary white + 1px #e4dbd2; danger white + red text; accent text #a8461a; border #e4dbd2; card radius 20px; white page; light only.

Outside v2.css lines 109-287 (lines 1-108 are the older `v2-*` night page: v2-r line 46, v2-chg line 54, v2-savebar line 14/68-72, v2-card line 44, v2-tag line 63): the same tokens apply from look.css to `.v2-r`, `.v2-chg`, `.v2-savebar` (+ `v2-save`, `v2-undo` test ids), `.v2-card`, `.v2-tag`.

| Where | Selector | Touches | New look sets |
|---|---|---|---|
| v2.css:115 | `.ev2.ev2-page` | colour/size | layout / unchanged or colour token only (see look.css) |
| v2.css:116 | `@media (min-width: 481px)` | size | **GAP-RULE: not restyled (neutral layout only)** |
| v2.css:117 | `.ev2 .ev2-back` | colour/size/font | text #5f5248 |
| v2.css:118 | `.ev2 .ev2-tabs` | colour/size/radius | tab bar white with 1px #e4dbd2 border, 20px/15px radius; selected = #a8461a text, no shadow; min-height 48px |
| v2.css:119 | `.ev2 .ev2-tab` | colour/size/radius/font | tab bar white with 1px #e4dbd2 border, 20px/15px radius; selected = #a8461a text, no shadow; min-height 48px |
| v2.css:120 | `.ev2 .ev2-tab[aria-selected="true"]` | colour | tab bar white with 1px #e4dbd2 border, 20px/15px radius; selected = #a8461a text, no shadow; min-height 48px |
| v2.css:121 | `.ev2 .ev2-chips` | size | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:122 | `.ev2 .ev2-chip` | colour/size/radius | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:123 | `.ev2 .ev2-chip-a` | font | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:124 | `.ev2 .ev2-chip-b` | font | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:125 | `.ev2 .ev2-chip-on` | colour | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:126 | `.ev2 .ev2-chip-tag` | colour/font | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:127 | `.ev2 .ev2-chip-tag-cancelled` | colour | 1px #e4dbd2 border, 15px radius, no thick bottom edge; on = #a8461a text on white with #a8461a border; tag text #5f5248 |
| v2.css:128 | `.ev2 .ev2-title` | size/font | 28px/700, line-height 1.15, #1d0a03 text |
| v2.css:129 | `.ev2 .ev2-scope` | colour/size/font | text #5f5248 |
| v2.css:130 | `.ev2 .ev2-fact` | colour/size/radius | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:131 | `.ev2 .ev2-fact:active` | colour/size | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:132 | `.ev2 .ev2-fact-1` | size | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:133 | `.ev2 .ev2-fact-k` | colour/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:134 | `.ev2 .ev2-fact-v` | colour/size/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:135 | `.ev2 .ev2-fact-go` | colour | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:136 | `.ev2 .ev2-btn, .ev2-sheet .ev2-btn` | colour/size/radius/font | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:137 | `.ev2 .ev2-btn-primary, .ev2-sheet .ev2-btn-primary` | colour | bg #f0703a, text #1d0a03, 15px radius, 17px/600, min-height 52px |
| v2.css:138 | `.ev2 .ev2-btn-secondary, .ev2-sheet .ev2-btn-secondary` | colour | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:139 | `.ev2 .ev2-btn-danger, .ev2-sheet .ev2-btn-danger` | colour | white, red text, 1px #e4dbd2 border (solid variant keeps red fill) |
| v2.css:140 | `.ev2 .ev2-btn-danger-solid, .ev2-sheet .ev2-btn-danger-solid` | colour | white, red text, 1px #e4dbd2 border (solid variant keeps red fill) |
| v2.css:141 | `.ev2 .ev2-btn-big, .ev2-sheet .ev2-btn-big` | size/font | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:142 | `.ev2 .ev2-label` | colour/size/font | text #5f5248 |
| v2.css:143 | `.ev2 .ev2-input, .ev2-sheet .ev2-input` | colour/size/radius/font | 1px #e4dbd2 border, 15px radius, 52px min-height |
| v2.css:144 | `.ev2 textarea.ev2-input, .ev2-sheet textarea.ev2-input` | size | 1px #e4dbd2 border, 15px radius, 52px min-height |
| v2.css:145 | `.ev2 .ev2-hint` | colour/font | text #5f5248 |
| v2.css:146 | `.ev2 .ev2-error` | colour/font | layout / unchanged or colour token only (see look.css) |
| v2.css:147 | `.ev2 .ev2-warn` | colour/size/radius/font | layout / unchanged or colour token only (see look.css) |
| v2.css:148 | `.ev2 .ev2-pill` | colour/size/radius/font | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:149 | `.ev2 .ev2-pill-off` | colour | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:150 | `.ev2 .ev2-pill-red` | colour | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:151 | `.ev2 .ev2-group` | colour/size/font | layout / unchanged or colour token only (see look.css) |
| v2.css:152 | `.ev2 .ev2-small` | colour/font | text #5f5248 |
| v2.css:153 | `.ev2 .ev2-textlink` | colour/size/font | text #5f5248 |
| v2.css:154 | `.ev2 .ev2-link` | colour/font | #a8461a text |
| v2.css:155 | `.ev2 .ev2-switch-row` | size/font | on colour #a8461a; off #cfc6bd |
| v2.css:156 | `.ev2 .ev2-switch` | colour/size/radius | on colour #a8461a; off #cfc6bd |
| v2.css:157 | `.ev2 .ev2-switch::after` | colour/size/radius | on colour #a8461a; off #cfc6bd |
| v2.css:158 | `.ev2 .ev2-switch[aria-checked="true"]` | colour | on colour #a8461a; off #cfc6bd |
| v2.css:160 | `.ev2 .ev2-radio` | size/font | accent-color #a8461a |
| v2.css:161 | `.ev2 .ev2-radio input` | colour/size | accent-color #a8461a |
| v2.css:162 | `.ev2 .ev2-choice, .ev2-sheet .ev2-choice` | colour/size/radius | 1px #e4dbd2 border, pill shape kept; selected = #a8461a text on white with #a8461a border |
| v2.css:163 | `.ev2 .ev2-choice[aria-pressed="true"], .ev2-sheet .ev2-choice[aria-pressed="true"]` | colour | 1px #e4dbd2 border, pill shape kept; selected = #a8461a text on white with #a8461a border |
| v2.css:164 | `.ev2 .ev2-person` | colour/size/radius/font | 1px #e4dbd2 border, pill shape kept; selected = #a8461a text on white with #a8461a border |
| v2.css:165 | `.ev2 .ev2-person-x` | colour/size | 1px #e4dbd2 border, pill shape kept; selected = #a8461a text on white with #a8461a border |
| v2.css:166 | `.ev2 .ev2-linkbox` | colour/size/radius | #a8461a text |
| v2.css:170 | `.ev2-sheet .ev2-sheet-scrim` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:171 | `.ev2-sheet .ev2-sheet-panel` | colour/size/radius | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:173 | `.ev2-sheet .ev2-sheet-grab` | colour/size/radius | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:175 | `.ev2-sheet .ev2-sheet-title` | size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:176 | `.ev2-sheet .ev2-sheet-x` | colour/size/radius/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:179 | `.ev2 .card, .ev2-sheet .card` | colour/radius | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:180 | `.ev2 .lab` | colour/font | text #5f5248 |
| v2.css:181 | `.ev2 .grp` | size | layout / unchanged or colour token only (see look.css) |
| v2.css:182 | `.ev2 .flyer` | colour/size/radius/font | layout / unchanged or colour token only (see look.css) |
| v2.css:183 | `.ev2 .flyer.f1` | colour | layout / unchanged or colour token only (see look.css) |
| v2.css:184 | `.ev2 .flyer.none` | colour | layout / unchanged or colour token only (see look.css) |
| v2.css:185 | `.ev2 .fpill` | colour/size/radius/font | layout / unchanged or colour token only (see look.css) |
| v2.css:186 | `.ev2 .fb-list` | size | layout / unchanged or colour token only (see look.css) |
| v2.css:188 | `.ev2 .trow b` | size/font | layout / unchanged or colour token only (see look.css) |
| v2.css:189 | `.ev2 .pill` | colour/size/radius/font | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:190 | `.ev2 .pill.off` | colour | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:191 | `.ev2 .pill.x` | colour | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:194 | `.ev2 .fopt` | colour/size/radius/font | 1px #e4dbd2 border, pill shape kept; selected = #a8461a text on white with #a8461a border |
| v2.css:195 | `.ev2 .fbtn` | colour/size/radius | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:196 | `.ev2 .fbtn:active` | colour/size | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:197 | `.ev2 .fbtn > span:first-child` | size | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:199 | `.ev2 .fbtn b` | font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:200 | `.ev2 .fbtn .s` | colour/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:201 | `.ev2 .only` | colour/size/radius/font | #a8461a text on white-ish with #e4dbd2 border; off = #5f5248 on #f5f1ed; red unchanged |
| v2.css:202 | `.ev2 .fgo` | colour/size/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:203 | `.ev2-sheet .row` | colour/size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:204 | `.ev2-sheet .row:first-child` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:205 | `.ev2-sheet .row > span:first-child` | size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:206 | `.ev2-sheet .row b` | font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:207 | `.ev2-sheet .row .v` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:208 | `.ev2-sheet .hint` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:211 | `.ev2 .btn, .ev2-sheet .btn` | colour/size/radius/font | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:213 | `.ev2 .btn.pri, .ev2-sheet .btn.pri` | colour | bg #f0703a, text #1d0a03, 15px radius, 17px/600, min-height 52px |
| v2.css:214 | `.ev2 .btn.dan, .ev2-sheet .btn.dan` | colour | white, red text, 1px #e4dbd2 border (solid variant keeps red fill) |
| v2.css:215 | `.ev2 .btn.dan.solid, .ev2-sheet .btn.dan.solid` | colour | white, red text, 1px #e4dbd2 border (solid variant keeps red fill) |
| v2.css:216 | `.ev2 .btn.dan.fcan` | colour/size | white, red text, 1px #e4dbd2 border (solid variant keeps red fill) |
| v2.css:217 | `.ev2 .btn.sec, .ev2-sheet .btn.sec` | colour | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:218 | `.ev2 .why, .ev2-sheet .why` | colour/size/font | text #5f5248 |
| v2.css:219 | `.ev2-sheet .warn` | colour/size/radius/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:220 | `.ev2-sheet .txt` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:221 | `.ev2-sheet .radio` | size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:222 | `.ev2-sheet .radio input` | colour/size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:225 | `.ev2 .hub` | size | layout / unchanged or colour token only (see look.css) |
| v2.css:226 | `.ev2 .hub .grp` | size | layout / unchanged or colour token only (see look.css) |
| v2.css:227 | `.ev2 .going` | size | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:229 | `.ev2 .av i` | colour/size/radius/font | layout / unchanged or colour token only (see look.css) |
| v2.css:232 | `.ev2 .tile` | size | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:233 | `.ev2 .num` | font | layout / unchanged or colour token only (see look.css) |
| v2.css:234 | `.ev2 .quiet` | colour/font | text #5f5248 |
| v2.css:235 | `.ev2 .grp > .lab.hd` | colour/font | text #5f5248 |
| v2.css:236 | `.ev2 .fbtn.ln` | size | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:237 | `.ev2 .fbtn.ln .lt` | colour/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:238 | `.ev2 .fbtn.ln .lv` | colour/size/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:239 | `.ev2 .fgo` | colour/size/font | white card, 1px #e4dbd2 border, 20px radius, no shadow, no orange bottom edge; arrow #a8461a |
| v2.css:240 | `.ev2 .box, .ev2-sheet .box` | colour/size/radius/font | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:241 | `.ev2 .txt, .ev2-sheet .txt` | colour/size/font | text #5f5248 |
| v2.css:243 | `.ev2-sheet .swrow` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:245 | `.ev2-sheet .sw` | colour/size/radius | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:246 | `.ev2-sheet .sw::after` | colour/size/radius | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:247 | `.ev2-sheet .sw.on` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:249 | `.ev2-sheet .card .row` | colour/size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:250 | `.ev2-sheet .card .row:last-child` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:252 | `.ev2-sheet .flab` | colour/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:253 | `.ev2-sheet .fld` | colour/size/radius/font | 1px #e4dbd2 border, 15px radius, 52px min-height |
| v2.css:255 | `.ev2-sheet .tchip` | colour/size/radius/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:256 | `.ev2-sheet .tchip.on, .ev2-sheet .tchip[aria-pressed="true"]` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:258 | `.ev2-sheet .pchip` | colour/size/radius/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:259 | `.ev2-sheet .pchip button` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:260 | `.ev2-sheet .grp` | size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:262 | `.ev2-sheet .pickrow .addb` | size | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:263 | `.ev2-sheet .pickres` | colour/radius | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:264 | `.ev2-sheet .pickopt` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:265 | `.ev2-sheet .pickopt:first-child` | colour | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:267 | `.ev2-sheet .err` | colour/size/font | sheet frame: 20px top radius, white, no shadow; title 22px/700; close button #f5f1ed |
| v2.css:270 | `.ev2 .back` | colour/size/font | text #5f5248 |
| v2.css:271 | `.ev2 .ttl` | size/font | 28px/700, line-height 1.15, #1d0a03 text |
| v2.css:272 | `.ev2 .sub` | colour/size/font | text #5f5248 |
| v2.css:273 | `.ev2 .grp .sub` | size | text #5f5248 |
| v2.css:275 | `.ev2.wi-page` | size | layout / unchanged or colour token only (see look.css) |
| v2.css:276 | `.ev2.wi-page .back, .ev2.wi-page .ttl, .ev2.wi-page .sub` | size | 28px/700, line-height 1.15, #1d0a03 text |
| v2.css:278 | `.ev2.wi-page .err` | colour/size/font | layout / unchanged or colour token only (see look.css) |
| v2.css:279 | `.ev2 .btn.big` | size/font | 15px radius, 52px min-height, 1px #e4dbd2 border, 17px/600 |
| v2.css:280 | `.ev2 .warn` | colour/size/radius/font | layout / unchanged or colour token only (see look.css) |
| v2.css:281 | `.ev2 .sent` | colour/size/font | layout / unchanged or colour token only (see look.css) |
| v2.css:282 | `.ev2 .inl` | colour/size/font | #a8461a text |
| v2.css:283 | `.ev2 .tcard` | colour/size/radius | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:284 | `.ev2 .tcard b` | font | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:285 | `.ev2 .tcard .s` | colour/font | white, 1px #e4dbd2 border, 20px radius (card), no shadow |
| v2.css:286 | `.ev2 .plist` | colour/size/font | layout / unchanged or colour token only (see look.css) |

## GAPs (classes used by v2 components but defined elsewhere / not defined)
- `ev2-chip-more` (EditorV2.tsx:155): no own rule, inherits `.ev2-chip`; fine.
- `ev2-chip-tag-` + dynamic suffix: only `-cancelled` is defined.
- `ev2-sheet-body`: no own rule; carries `ev2` so `.ev2 ...` rules apply inside the portalled sheet. The look reaches it through the `ev2-look` class on the `.ev2-sheet` portal root.
- `.r4-btn` inside `.v2-savebar` (v2.css:16) is defined in the R4 files, which this part must not touch; the look restyles the Save button by its test id instead.

- `.v2-btn` (GoLiveBar.tsx:84, "Put it live"; v2.css ~84, #C2410C): missed in the first pass. look.css now restyles it (#f0703a, 15px radius, 52px, 17px/600) plus a grey `:disabled`; the inline grey not-ready style still wins.
- Disabled states: `.r4-btn:disabled` / `.r4-btn-line:disabled` (r4.css) lost to the look's Save and Undo rules. look.css adds `:disabled` rules for both (grey, opacity .5, no accent).

## Coverage
139 of 140 colour/size/radius/font rules in v2.css 109-287 map to a look.css rule; 1 are layout only and stay as today.
