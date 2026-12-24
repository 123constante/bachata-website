// Prototype only: folds dist/ into one page.html.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const d = new URL('./dist/', import.meta.url);
const files = readdirSync(new URL('assets/', d));
const read = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(new URL('assets/' + f, d), 'utf8')).join('\n');
const js = read('.js').replace(/<\/script/gi, '<\\/script');
writeFileSync(new URL('./page.html', import.meta.url), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Put your draft live</title><meta name="claude:search" content="A tappable phone mockup of an organiser draft event: missing places are red on the page and the button says how many are left. Made-up data."><style>${read('.css')}</style></head><body><div id="root"></div><script type="module">${js}</script></body></html>`);
