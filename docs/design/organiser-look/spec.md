# Spec: organiser page on phones (mockup v14, frozen)

Extracted by script from the code that painted the mockup onto the live page at 390x844. Every CSS value and text below is what the owner approved.
It is paint code (DOM overrides), NOT code to ship: build the same result in the components as the brief says.

## The look

```js
function paint(cat) {
  const q = (t) => document.querySelector('[data-testid=' + t + ']');
  const css = (e, o) => e && Object.assign(e.style, o);
  const col = '#2a1611', black = 'rgb(12, 10, 13)';
  const name = q('org-photo-hero-name');
  const art = name.closest('article');
  const row = name.parentElement, box = row.parentElement, bio = q('hero-bio');
  if (row.previousElementSibling) row.previousElementSibling.style.display = 'none';
  css(name, { textShadow: 'none', backgroundImage: 'linear-gradient(110deg,#F4D89A,#E7BE6E 30%,#FBEFC4 50%,#D2A350 70%,#F4D89A)', webkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paddingBottom: '6px', marginBottom: '-6px' });
  const line = document.createElement('p'); line.textContent = cat;
  css(line, { margin: '0 0 8px', fontSize: '14px', fontWeight: '700', color: '#F6F1EA', textAlign: 'center' });
  row.after(line);
  const txt = bio ? bio.textContent.trim() : '';
  if (bio && (txt === cat || !txt.includes(' ') || /^[^.]{0,30} · [^.]{0,30}$/.test(txt))) bio.style.display = 'none';

  // brown: everything below the name block fades to and stays brown
  for (const e of art.querySelectorAll('section, section *, [data-testid=org-stats], [data-testid=org-stats] *')) if (getComputedStyle(e).backgroundColor === black) e.style.backgroundColor = 'transparent';
  let block = box; while (block.parentElement !== art) block = block.parentElement;
  for (let n = block.nextElementSibling; n; n = n.nextElementSibling) for (const e of [n, ...n.querySelectorAll('*')]) if (getComputedStyle(e).backgroundColor === black) e.style.backgroundColor = 'transparent';
  for (const e of art.children) if (e !== block && e.getAttribute('aria-hidden') === 'true') e.style.display = 'none';
  box.style.paddingBottom = '18px';
  box.style.backgroundImage = 'linear-gradient(180deg, transparent 0%, ' + col + ' 100%)';
  const top = block.getBoundingClientRect().bottom - art.getBoundingClientRect().top;
  art.style.backgroundColor = '#0C0A0D';
  art.style.backgroundImage = 'linear-gradient(180deg,#0C0A0D ' + (top - 1) + 'px,' + col + ' ' + top + 'px)';
  const link = [...document.querySelectorAll('a,button')].find((e) => /Something wrong on this page/.test(e.textContent));
  for (let e = link; e && !e.contains(art); e = e.parentElement) e.style.backgroundColor = e === link ? 'transparent' : col;
  for (let e = art.parentElement; e && e !== document.documentElement; e = e.parentElement) e.style.backgroundColor = col;

  const contact = q('org-get-in-touch'), team = q('org-team'), claim = q('public-claim-card');
  const next = document.querySelector('#upcoming'), past = document.querySelector('#past');

  if (team) {
    const h = team.querySelector('h2'); if (h) h.textContent = 'The team';
    css(team.querySelector('ul'), { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' });
    if (team.querySelector('ul')) for (const li of team.querySelector('ul').children) css(li, { width: '100px' });
  }
  const ul = contact && contact.querySelector('ul');
  if (ul) {
    css(ul, { gap: '0', border: '1px solid rgba(231,190,110,.3)', borderRadius: '14px', padding: '2px 6px 2px 10px', margin: '0 -2px', maxWidth: 'none', background: 'rgba(246,241,234,.035)' });
    [...ul.children].forEach((li, i) => {
      css(li, { padding: '8px 0', borderTop: i ? '1px solid rgba(246,241,234,.08)' : 'none' });
      const text = li.querySelector('a').lastElementChild, h = text.children[1];
      const sp = document.createElement('span'); sp.textContent = h.textContent; h.textContent = ''; h.appendChild(sp);
      css(text, { minWidth: '0' });
      css(h, { fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0', maxWidth: '100%' });
      css(sp, { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: '0' });
      const w = document.createElement('span');
      w.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#E7BE6E" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
      css(w, { display: 'inline-flex', flex: 'none' }); h.appendChild(w);
    });
  }

  for (const e of art.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(), st = getComputedStyle(e);
    if (e.tagName !== 'LI' && r.width >= 340 && parseFloat(st.borderLeftWidth) === 0) css(e, { borderTopColor: 'transparent', borderBottomColor: 'transparent' });
  }
  const secs = [contact, team, claim, next, past].filter(Boolean);
  for (const e of secs) css(e, { margin: '0', paddingTop: '28px', paddingBottom: '28px' });
  if (claim) css(claim, { margin: '10px 14px' });
  for (const s of secs) {
    const prev = s.previousElementSibling;
    if (prev && !secs.includes(prev) && prev !== block && prev.textContent.trim() === '' && !prev.querySelector('img,svg')) prev.style.display = 'none';
  }
  for (const e of [contact, team, next, past]) css(e && e.querySelector('h2'), { font: '800 13px Manrope, system-ui, sans-serif', letterSpacing: '.2em', textTransform: 'uppercase', color: '#E7BE6E', textAlign: 'center', margin: '4px 0 16px' });
}
```

## Failed sections

```js
function centreErrors() {
  const art = document.querySelector('[data-testid=org-photo-hero-name]').closest('article');
  const hits = [...art.querySelectorAll('p,span,div')].filter((e) => /^Couldn.t load/.test(e.textContent.trim()) && !e.querySelector('p,div'));
  for (const e of hits) {
    const box = e.tagName === 'SPAN' ? e.parentElement : e;
    if (/team/.test(box.textContent)) { const t = document.createElement('h2'); t.textContent = 'The team'; Object.assign(t.style, { font: '800 13px Manrope, system-ui, sans-serif', letterSpacing: '.2em', textTransform: 'uppercase', color: '#E7BE6E', textAlign: 'center', margin: '28px 0 8px' }); box.before(t); box.style.marginBottom = '20px'; }
    Object.assign(box.style, { display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', textAlign: 'center' });
  }
}
```

## Reading the paint code
- `row.previousElementSibling` = the hero meta row (gold eyebrow line, Full profile mark, Managed badge).
- `row` = the name row; `box` = the hero text block; `block` = the page header; `art` = the page article; `col` = the brown.
- The white line `cat` is `City · Category`.
- The one-word / "X · Y" bio test only stands in for "bio is the empty-bio fallback".
- Organiser's own view: the meta row is kept (chips) and the white line is not added.
