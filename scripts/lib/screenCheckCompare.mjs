// Pure comparer for scripts/screen-check.mjs: spec elements (mockup JSON) vs built elements
// (collected from the page). No browser, no I/O, so tests/screenCheckCompare.test.ts drives it.

const TOL_BOX = 2; // x, y, width, height, margin sides (px)
const TOL_FONT = 0.5; // font size, line height (px)

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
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
const label = (e) => {
  const cls = norm(e.cls).split(' ')[0];
  const t = norm(e.text);
  return `${e.tag}${cls ? `.${cls}` : ''}${t ? ` "${t.length > 40 ? `${t.slice(0, 40)}...` : t}"` : ''}`;
};

/** One difference per property that is out of tolerance. Text is compared on every pair, so an
 * anchored element (matched by selector, not text) or a blank built button cannot pass on its box. */
export function compareProps(spec, built) {
  const out = [];
  const add = (property, s, b) => out.push({ property, spec: String(s), built: String(b) });
  if (norm(spec.text) !== norm(built.text)) add('text', norm(spec.text) || '(none)', norm(built.text) || '(none)');
  for (const [k, name] of [['x', 'x'], ['y', 'y'], ['w', 'width'], ['h', 'height']]) {
    if (!near(Number(spec[k]), Number(built[k]), TOL_BOX)) add(name, Math.round(spec[k] * 10) / 10, Math.round(built[k] * 10) / 10);
  }
  // A textless pair outside inputs (qr box, icon button, textarea) is compared by position and size only.
  if (!norm(spec.text) && !norm(built.text) && spec.tag !== 'input') return out;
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
const boxDist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h);
const closest = (list, s) => list.reduce((best, e) => (best === null || dist(e, s) < dist(best, s) ? e : best), null);
// Textless divs (and the like) are layout containers: their content is checked element by element.
const CONTAINER = new Set(['div', 'section', 'main', 'header', 'footer', 'nav', 'form', 'ul', 'ol', 'li', 'article', 'aside']);

/**
 * Pair each spec element with at most one built element and each built element with at most one spec
 * element. A spec class named in `anchors` matches the built element carrying that anchor (main button,
 * photo circle); text elements match by exact visible text (same tag first, then nearest); textless
 * inputs and textareas match the same tag in order; other textless non-container elements (qr box, icon
 * button) match the nearest textless built element of the same tag. Textless containers are returned
 * as `layout` (not compared, counted in the output). Text is each element's OWN text (direct text
 * nodes), so a built button or text line with own text that is not paired is an extra wherever it sits,
 * inside a paired element or not. Only a button with empty own text inside a paired element is exempt.
 * Returns { pairs, missing, extras, layout }.
 */
export function matchElements(specEls, builtEls, anchors = {}) {
  const used = new Set();
  const free = (e) => !used.has(e.id);
  const pairs = [];
  const missing = [];
  const layout = [];
  const standIns = new Set();
  const plain = (e) => (e.backgroundColor === undefined || /^(transparent|rgba\(0, 0, 0, 0\))$/.test(String(e.backgroundColor).trim()))
    && (sides(e.margin ?? '0px') ?? [1]).every((n) => n === 0);
  const standIn = (d, s) => {
    // The descendant's own background and margin are dropped by the merge, so only a plain one may stand in.
    if (!plain(d)) return null;
    let best = null;
    for (const w of builtEls) {
      if (!free(w) || norm(w.text) !== '' || !d.ancestors.includes(w.id)) continue;
      if (builtEls.filter((e) => norm(e.text) !== '' && (e.ancestors ?? []).includes(w.id)).length !== 1) continue;
      if (boxDist(w, s) >= boxDist(d, s)) continue;
      if (!best || boxDist(w, s) < boxDist(best, s)) best = w;
    }
    if (!best) return null;
    const { x, y, w, h, backgroundColor, margin, id, tag, cls, kind, anchor } = best;
    return { wrapperId: best.id, merged: { ...d, id, tag, cls, kind, anchor, x, y, w, h, backgroundColor, margin } };
  };
  const take = (s, b) => { used.add(b.id); pairs.push({ spec: s, built: b }); };
  // An anchor whose selector found nothing on the page falls back to text matching.
  const present = new Set(builtEls.map((e) => e.anchor).filter(Boolean));
  const anchorOf = (s) => norm(s.cls).split(' ').find((c) => anchors[c] && present.has(c));
  const done = new Set();
  for (const s of specEls) {
    const a = anchorOf(s);
    if (!a) continue;
    done.add(s);
    const b = builtEls.find((e) => free(e) && e.anchor === a);
    if (b) take(s, b); else missing.push(s);
  }
  for (const s of specEls) {
    if (done.has(s)) continue;
    const text = norm(s.text);
    if (!text) {
      if (CONTAINER.has(s.tag)) { layout.push(s); continue; }
      const sameTag = builtEls.filter((e) => free(e) && e.tag === s.tag && !norm(e.text));
      const b = s.tag === 'input' || s.tag === 'textarea' ? sameTag[0] : closest(sameTag, s);
      if (b) take(s, b); else missing.push(s);
      continue;
    }
    const same = builtEls.filter((e) => free(e) && norm(e.text) === text);
    const sameTag = same.filter((e) => e.tag === s.tag);
    // Nearest of the same tag first: a button and its inner span share a text; the tag rule picks the button.
    const b = closest(sameTag.length ? sameTag : same, s);
    // standIn: a free wrapper with no own text and exactly one text-bearing descendant (this one) stands
    // for the label when its box is closer to the spec box than the descendant's own box.
    const stand = b && b.ancestors?.length ? standIn(b, s) : null;
    if (stand) { used.add(stand.wrapperId); standIns.add(stand.wrapperId); take(s, stand.merged); used.add(b.id); }
    else if (b) take(s, b); else missing.push(s);
  }
  // Text is own text, so a paired parent says nothing about its children: only an empty-text button inside one is exempt.
  const inside = (e, ids) => (e.ancestors ?? []).some((a) => ids.has(a));
  // A stand-in wrapper pairs no element of its own, so it exempts nothing inside it.
  const paired = new Set([...used].filter((i) => !standIns.has(i)));
  const extraOf = (e) => !used.has(e.id) && ((e.kind === 'button' && (norm(e.text) !== '' || !inside(e, paired))) || (e.kind === 'line' && norm(e.text) !== ''));
  const extraIds = new Set(builtEls.filter(extraOf).map((e) => e.id));
  // One line per extra: an extra button's inner label is not reported again.
  const extras = builtEls.filter((e) => extraIds.has(e.id) && !inside(e, extraIds));
  return { pairs, missing, extras, layout };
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
