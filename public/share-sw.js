// The Flyer inbox share target (public/flyer-inbox.webmanifest). It answers ONE request: the POST Android sends
// when a flyer is shared. The share is kept on the phone, then the inbox page opens and uploads it.
// It caches nothing and leaves every other request alone. The database shape is read by
// src/modules/organiser/flyer-inbox/shareStore.ts: change both together (shareSw.test.ts runs them on one database).
// To undo it, replace this file with a worker that unregisters itself: deleting the file leaves this one installed on phones, still keeping shares.
const INBOX = '/account/flyer-inbox';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

function keep(share) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('flyer-inbox-shares', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('shares', { keyPath: 'key' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('shares', 'readwrite');
        // Only a finished transaction is on the phone: a full disk shows up as an abort.
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
        tx.objectStore('shares').add(share);
      } catch (error) { db.close(); reject(error); }
    };
  });
}

async function store(request) {
  const form = await request.formData();
  const words = [];
  for (const name of ['title', 'text', 'url']) {
    const value = form.get(name);
    const said = typeof value === 'string' ? value.trim() : '';
    // Apps often send the same link as both text and url.
    if (said && !words.some((w) => w.includes(said))) words.push(said);
  }
  const files = form.getAll('pictures').filter((value) => typeof value !== 'string');
  const pictures = await Promise.all(files.map(async (file) => ({ type: file.type, bytes: await file.arrayBuffer() })));
  // A new key for every share, so a second one never lands on one still waiting. It stays the card's key for good.
  const key = crypto.randomUUID();
  await keep({ key, at: Date.now(), words: words.join('\n'), pictures });
  return key;
}

/** With no signal the inbox page cannot open, so the answer is given here. */
function offlinePage(kept, next) {
  const title = kept ? 'Got it' : 'Could not keep that share';
  const text = kept
    ? 'No signal, so it is kept on this phone. It sends when you have signal and the Flyer inbox is open.'
    : 'This phone could not keep it: its storage may be full or switched off. Nothing was added. Free some space, then share it again.';
  const go = kept ? `<script>addEventListener('online', () => location.replace('${next}'))</script>` : '';
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Flyer inbox</title>
<style>body{margin:0;padding:16px;font:16px/1.4 system-ui,sans-serif;color:#1d0a03;background:#fff}h1{font-size:24px}a{display:block;padding:14px;border-radius:14px;background:#1d0a03;color:#fff;font-weight:700;text-align:center;text-decoration:none}</style></head>
<body><h1>${title}</h1><p>${text}</p><a href="${next}">Open the inbox</a>${go}</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function receive(request) {
  const key = await store(request).catch(() => null);
  const next = `${INBOX}?share=${key || 'failed'}`;
  return self.navigator.onLine === false ? offlinePage(!!key, next) : Response.redirect(next, 303);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method === 'POST' && new URL(event.request.url).pathname === `${INBOX}/receive`) {
    event.respondWith(receive(event.request));
  }
});
