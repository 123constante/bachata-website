// Prototype only: folds dist/ into one page.html with the live site's switches already applied.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const d = new URL('./dist/', import.meta.url);
const files = readdirSync(new URL('assets/', d));
const read = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(new URL('assets/' + f, d), 'utf8')).join('\n');
const js = read('.js').replace(/<\/script/gi, '<\\/script');
writeFileSync(new URL('./page.html', import.meta.url), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign-in popup mockup</title><meta name="claude:search" content="A tappable phone mockup of a sign-in popup on an event page: one email box, then an eight-digit code, then back to the event. Buttons at the top jump to each state. All data is made up."><style>${read('.css')}</style></head><body><div id="root"></div><script type="module">${js}</script></body></html>`);
