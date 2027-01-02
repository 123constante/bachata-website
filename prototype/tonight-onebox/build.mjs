// node build.mjs <outDir>: vite build, then inline the script and styles into <outDir>/page.html
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const out = path.resolve(process.argv[2]);
const here = import.meta.dirname;
execSync(`npx vite build --config "${path.join(here, 'vite.config.mjs')}"`, { cwd: path.resolve(here, '../..'), stdio: 'inherit', env: { ...process.env, OUT: path.join(out, 'dist') } });
const dir = path.join(out, 'dist', 'assets');
const left = fs.readdirSync(dir).filter((f) => !/\.(js|css)$/.test(f));
const MIME = { woff2: 'font/woff2', woff: 'font/woff', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp' };
const embed = (text) => left.reduce((t, f) => t.split(`/assets/${f}`).join(`data:${MIME[f.split('.').pop()] ?? 'application/octet-stream'};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`), text);
const read = (ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const js = embed(read('.js')).replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(path.join(out, 'page.html'), `<!DOCTYPE html>\n<html lang="en-GB">\n<meta charset="utf-8">\n<title>Tonight: the dark pop-up</title>\n<meta name="claude:search" content="Tappable drawing: after joining tonight a dark pop-up asks what you are up for">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style>${embed(read('.css'))}</style>\n<div id="root"></div>\n<script type="module">${js}</script>\n`);
console.log(fs.statSync(path.join(out, 'page.html')).size);
const page = fs.readFileSync(path.join(out, 'page.html'), 'utf8');
if (page.includes('/assets/')) console.log('NOT INLINED: a /assets/ link is still in the page');
