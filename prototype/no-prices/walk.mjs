// node walk.mjs <outDir>: Dell only. One shot of the admin festival page.
import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";
const out = path.resolve(process.argv[2]);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(pathToFileURL(path.join(out, "page.html")).href);
await page.getByText("Ticket link").waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, "admin.png"), fullPage: true });
await browser.close();
