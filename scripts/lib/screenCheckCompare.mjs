// Pure comparer for scripts/screen-check.mjs: spec elements (mockup JSON) vs built elements
// (collected from the page). No browser, no I/O, so tests/screenCheckCompare.test.ts drives it.

export const TOL_BOX = 2; // x, y, width, height, margin sides (px)
export const TOL_FONT = 0.5; // font size, line height (px)

export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const px = (v) => (/^-?[\d.]+px$/.test(String(v)) ? parseFloat(v) : null);
const colour = (v) => String(v ?? '').replace(/\s+/g, '');

/** "6px 78px 16px" -> four numbers (top right bottom left), or null when not all px. */
export const sides = (v) => {
  const p = String(v ?? '').trim().split(/\s+/).map(px);
  if (p.length === 0 || p.length > 4 || p.some((n) => n === null)) return null;
  const [t, r = t, b = t, l = r] = p;
  return [t, r, b, l];
};

const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** Short element label used in every difference line. */
export const label = (e) => {
  const cls = norm(e.cls).split(' ')[0];
  const t = norm(e.text);
  return `${e.tag}${cls ? `.${cls}` : ''}${t ? ` "${t.length > 40 ? `${t.slice(0, 40)}...` : t}"` : ''}`;
};

/** One difference per property that is out of tolerance. */
export function compareProps(spec, built) {
  const out = [];
  const add = (property, s, b) => out.push({ property, spec: String(s), built: String(b) });
  for (const [k, name] of [['x', 'x'], ['y', 'y'], ['w', 'width'], ['h', 'height']]) {
    if (!near(Number(spec[k]), Number(built[k]), TOL_BOX)) add(name, Math.round(spec[k] * 10) / 10, Math.round(built[k] * 10) / 10);
  }
  // A textless built box (photo circle holding an image) has no text style to compare.
  if (!norm(built.text) && norm(spec.text)) {
    if (colour(spec.backgroundColor) !== colour(built.backgroundColor)) add('backgroundColor', spec.backgroundColor, built.backgroundColor);
    const a = sides(spec.margin);
    const b = sides(built.margin);
    if (a && b ? a.some((v, i) => !near(v, b[i], TOL_BOX)) : String(spec.margin) !== String(built.margin)) add('margin', spec.margin, built.margin);
    return out;
  }
  for (const k of ['fontSize', 'lineHeight']) {
    const a = px(spec[k]);
    const b = px(built[k]);
    if (a !== null && b !== null ? !near(a, b, TOL_FONT) : String(spec[k]) !== String(built[k])) add(k, spec[k], built[k]);
  }
  if (String(spec.fontWeight) !== String(built.fontWeight)) add('fontWeight', spec.fontWeight, built.fontWeight);
  if (colour(spec.color) !== colour(built.color)) add('color', spec.color, built.color);
  if (colour(spec.backgroundColor) !== colour(built.backgroundColor)) add('backgroundColor', spec.backgroundColor, built.backgroundColor);
  const sm = sides(spec.margin);
  const bm = sides(built.margin);
  if (sm && bm ? sm.some((v, i) => !near(v, bm[i], TOL_BOX)) : String(spec.margin) !== String(built.margin)) add('margin', spec.margin, built.margin);
  return out;
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const closest = (list, s) => list.reduce((best, e) => (best === null || dist(e, s) < dist(best, s) ? e : best), null);

/**
 * Pair each spec element with one built element. Text elements match by visible text (same tag first,
 * then nearest); a spec class named in `anchors` matches the built element carrying that anchor (main
 * button, photo circle); textless inputs match visible inputs in order; other textless boxes are layout
 * containers and are not compared. Returns { pairs, missing, extras }.
 */
export function matchElements(specEls, builtEls, anchors = {}) {
  const used = new Set();
  const free = (e) => !used.has(e.id);
  const pairs = [];
  const missing = [];
  const take = (s, b) => { used.add(b.id); pairs.push({ spec: s, built: b }); };
  // An anchor whose selector found nothing on the page falls back to text matching.
  const present = new Set(builtEls.map((e) => e.anchor).filter(Boolean));
  const anchorOf = (s) => norm(s.cls).split(' ').find((c) => anchors[c] && present.has(c));
  for (const s of specEls) {
    const a = anchorOf(s);
    if (!a) continue;
    const b = builtEls.find((e) => free(e) && e.anchor === a);
    if (b) take(s, b); else missing.push(s);
  }
  const done = new Set(pairs.map((p) => p.spec));
  for (const s of specEls) {
    if (done.has(s) || missing.includes(s)) continue;
    const text = norm(s.text);
    if (!text) {
      if (s.tag !== 'input') continue;
      const b = builtEls.find((e) => free(e) && e.tag === 'input');
      if (b) take(s, b); else missing.push(s);
      continue;
    }
    const same = builtEls.filter((e) => free(e) && norm(e.text) === text);
    const sameTag = same.filter((e) => e.tag === s.tag);
    const pool = sameTag.length ? sameTag : same;
    // Deepest of the nearest: a button and its inner span share a text; the tag rule picks the button.
    const b = closest(pool, s);
    if (b) take(s, b); else missing.push(s);
  }
  const specTexts = specEls.map((s) => norm(s.text)).filter(Boolean);
  const matchedTexts = new Set(pairs.map((p) => norm(p.built.text)));
  const known = (t) => matchedTexts.has(t) || specTexts.some((st) => st.includes(t) || t.includes(st));
  const extras = builtEls.filter((e) => {
    if (used.has(e.id)) return false;
    const t = norm(e.text);
    if (e.kind === 'button') return !specTexts.includes(t);
    return e.kind === 'line' && t !== '' && !known(t);
  });
  return { pairs, missing, extras };
}

/** Every difference for one case: missing spec text, extra buttons/lines, property mismatches. */
export function diffCase(caseName, specEls, builtEls, anchors = {}) {
  const { pairs, missing, extras } = matchElements(specEls, builtEls, anchors);
  const diffs = [];
  for (const s of missing) diffs.push({ case: caseName, element: label(s), property: 'present', spec: 'yes', built: 'missing' });
  for (const e of extras) diffs.push({ case: caseName, element: label(e), property: 'present', spec: 'absent', built: `extra ${e.kind}` });
  for (const { spec, built } of pairs) {
    for (const d of compareProps(spec, built)) diffs.push({ case: caseName, element: label(spec), ...d });
  }
  return diffs;
}

/** Split differences into kept and excepted. An exception names case ('*' = any), element (substring of the label) and property ('*' = any). */
export function applyExceptions(diffs, exceptions = []) {
  const hit = (d, x) => (x.case === '*' || x.case === d.case) && d.element.includes(x.element) && (x.property === '*' || x.property === d.property);
  const kept = [];
  const excepted = [];
  for (const d of diffs) (exceptions.some((x) => hit(d, x)) ? excepted : kept).push(d);
  return { kept, excepted };
}

export const formatDiff = (d) => `${d.case}, ${d.element}, ${d.property}, ${d.spec}, ${d.built}`;
