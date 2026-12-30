import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const d = 'C:/Users/ecual/.claude/plans/raffle-friend-mockups/page.shots';
const b = await chromium.launch({ executablePath: 'C:/Users/ecual/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe' }); const p = await b.newPage({ viewport: { width: 1400, height: 800 } });
fs.writeFileSync(d + '/sheet.html', '<body style="margin:0;background:#08f;display:flex;flex-wrap:wrap;gap:6px">' + [1,2,3,4,5].map((n) => `<div style="width:228px;height:600px;overflow:hidden"><img src="${n}.png" style="width:228px"></div>`).join(''));
await p.goto(pathToFileURL(d + '/sheet.html').href); await p.screenshot({ path: d + '/sheet2.png', fullPage: true }); await b.close();
