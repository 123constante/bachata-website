// Prototype only: folds dist/ into one page.html with the live site's switches already applied.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const d = new URL('./dist/', import.meta.url);
const files = readdirSync(new URL('assets/', d));
const read = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(new URL('assets/' + f, d), 'utf8')).join('\n');
const js = read('.js').replace(/<\/script/gi, '<\\/script');
writeFileSync(new URL('./page.html', import.meta.url), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Organiser screens: 36 of 36 are the real app screens</title><meta name="claude:search" content="A phone-sized mockup of an event organiser's screens, filled with made-up data. Tap the chips in the grey bar at the top to move between screens such as Weekly, Tickets, Door, Team, Get paid, Add a page and Welcome. Light page with warm peach blocks, round chips and one dark button at the bottom. Also called a clickable prototype or a screen walkthrough."><style>${read('.css')}</style></head><body><div id="root"></div><script type="module">${js}</script></body></html>`);
