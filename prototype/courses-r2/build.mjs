// node build.mjs <outDir>: vite build, then inline the script and styles into <outDir>/page.html. Runs on a laptop only.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2]);
const here = import.meta.dirname;
execSync(`npx vite build --config "${path.join(here, 'vite.config.mjs')}"`, { cwd: path.resolve(here, '../..'), stdio: 'inherit', env: { ...process.env, OUT: path.join(out, 'dist') } });
const dir = path.join(out, 'dist', 'assets');
const read = (ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const js = read('.js').replace(/<\/script/gi, '<\\/script');
const head = fs.readFileSync(path.join(here, 'index.html'), 'utf8').match(/<link [^>]+>/g).join('\n');
fs.writeFileSync(path.join(out, 'page.html'), `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Calendar labels drawing</title>\n<meta name="viewport" content="width=device-width,initial-scale=1">\n${head}\n<style>${read('.css')}</style>\n<div id="root"></div>\n<script type="module">${js}</script>\n`);
