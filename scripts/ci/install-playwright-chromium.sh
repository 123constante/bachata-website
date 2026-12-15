#!/usr/bin/env bash
# Install Playwright chromium for the live-check workflows WITHOUT apt in the
# normal path (P395). The runner image already ships every shared library
# chromium needs; `--with-deps` only added fonts and failed intermittently
# ("Unable to locate package fonts-unifont"). So: download the browser, probe a
# real launch, and only fall back to `install-deps` (apt, retried) when the
# browser truly cannot start. Prints which path ran: a line starting with
# "PLAYWRIGHT-INSTALL:".
# Test hook: PW_INSTALL_FORCE_FALLBACK=1 treats the FIRST probe as failed so the
# fallback path can be proven on demand. No workflow sets it.
set -euo pipefail

probe() {
  node --input-type=module -e "
    import { chromium } from '@playwright/test';
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent('<p>ok</p>');
      const text = await page.textContent('p');
      if (text !== 'ok') throw new Error('probe read back ' + JSON.stringify(text));
    } finally {
      await browser.close();
    }
  "
}

npx playwright install chromium

if [ "${PW_INSTALL_FORCE_FALLBACK:-}" = "1" ]; then
  echo "probe skipped: PW_INSTALL_FORCE_FALLBACK=1 forces the fallback path" >&2
elif probe; then
  echo "PLAYWRIGHT-INSTALL: path=no-apt"
  exit 0
else
  echo "launch probe failed; falling back to install-deps" >&2
fi

tries=0
installed=0
while [ "$tries" -lt 3 ]; do
  tries=$((tries + 1))
  if npx playwright install-deps chromium; then
    installed=1
    break
  fi
  if [ "$tries" -lt 3 ]; then
    sleep 30
  fi
done

if [ "$installed" = "1" ] && probe; then
  echo "PLAYWRIGHT-INSTALL: path=apt-fallback (tries=$tries)"
  exit 0
fi
echo "PLAYWRIGHT-INSTALL: FAILED"
exit 1
