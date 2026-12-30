/** Brings one field to the middle of the screen, puts the cursor in it and rings it until it is left. Null = the top of the screen. */
export function showField(id: string | null) {
  const el = id ? document.getElementById(id) : null;
  if (!el) { scrollTo(0, 0); return; }
  const field = el.matches('input, select, button') ? el : el.querySelector('button') ?? el;
  // The photo field itself is hidden: its button is the label around it.
  const seen = el.closest<HTMLElement>('.nb-add') ?? el;
  (seen.closest('.cm-bad') ?? seen).scrollIntoView({ block: 'center' });
  field.focus({ preventScroll: true });
  seen.dataset.here = '';
  field.addEventListener('blur', () => { delete seen.dataset.here; }, { once: true });
}
