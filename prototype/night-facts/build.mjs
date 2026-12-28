// node build.mjs <outDir>: vite build, then inline the script and styles into <outDir>/page.html
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const out = path.resolve(process.argv[2]);
const here = import.meta.dirname;
execSync(`npx vite build --config "${path.join(here, 'vite.config.mjs')}"`, { cwd: path.resolve(here, '../..'), stdio: 'inherit', env: { ...process.env, OUT: path.join(out, 'dist') } });
const dir = path.join(out, 'dist', 'assets');
const read = (ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const js = read('.js').replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(path.join(out, 'page.html'), `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Night facts: one date&rsquo;s venue and flyer everywhere</title>\n<meta name="claude:search" content="A tappable phone drawing of the raffle winner card, pick list, emails and the organiser venue-change sheets, with made-up data. Buttons at the top switch screen and state.">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style>${read('.css')}</style>\n<div id="root"></div>\n<script type="module">${js}</script>\n`);
console.log(fs.statSync(path.join(out, 'page.html')).size);
