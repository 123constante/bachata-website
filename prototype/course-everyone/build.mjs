// node prototype/course-everyone/build.mjs : builds app.html, one self-contained file (never part of the live build).
// The one change to a real part: the fifth "Add event" icon in the header, swapped in at build time (src/ is untouched).
import { build } from 'vite';
import react from '@vitejs/plugin-react-swc';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
process.chdir(root); // Tailwind reads its paths from here.
const on = ['NAV_V2', 'NAV_V3', 'MENU_V2', 'HOME_POLISH', 'ORGANISER_P3', 'ORGANISER_SELF_SERVE'];
const addEvent = {
  name: 'add-event-icon',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/components/NavV3Bar.tsx')) return null;
    code = code.replace(/\r\n/g, '\n');
    const end = '      </nav>\n    </div>\n  );';
    if (code.split(end).length !== 2) throw new Error('NavV3Bar changed: update the Add event swap');
    const icon = '        <button type="button" className="nv3-btn" data-act="add-event" onClick={() => window.dispatchEvent(new Event(\'ce-add\'))}><i aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 13, background: \'#ffa600\', color: \'#000\', font: \'700 22px/25px system-ui\' }}>+</i><b>Add event</b></button>\n';
    return { code: code.replace(end, () => icon + end), map: null };
  },
};
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-'));
await build({
  root: here, envDir: here, configFile: false, logLevel: 'warn', plugins: [addEvent, react()],
  resolve: { alias: [{ find: /^@\/components\/(AnimatedRoutes|profile\/ProfileCompletionChrome|profile\/OldPhotoSheet)$/, replacement: path.join(here, 'mock.ts') }, { find: '@', replacement: path.join(root, 'src') }] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: out, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
const dir = path.join(out, 'assets');
const read = (ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
// Libraries carry a few raw control bytes inside their strings: written as \xNN so the integrity guard can read the file.
const js = read('.js').replace(/<\/script/gi, '<\\/script').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
fs.writeFileSync(path.join(here, 'app.html'), `<!DOCTYPE html>\n<!-- course-everyone-screens: built by build.mjs from screens.tsx, data.ts, main.tsx. Made-up data. Do not edit by hand. -->\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Add your course</title>\n<style>${read('.css')}</style>\n<div id="root"></div>\n<script type="module">${js}</script>\n`);
fs.rmSync(out, { recursive: true, force: true });
console.log('app.html', fs.statSync(path.join(here, 'app.html')).size);
