self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function receive(request) {
  const form = await request.formData();
  const pictures = form.getAll('pictures').filter((value) => typeof value !== 'string');
  const result = {
    text: ['title', 'text', 'url'].map((name) => form.get(name)).filter(Boolean).join('\n'),
    files: pictures.map((file) => ({ type: file.type, size: file.size })),
  };
  const cache = await caches.open('share-test');
  await cache.delete('/share-test/picture');
  await cache.delete('/share-test/result.json');
  if (pictures[0]) {
    const headers = { 'Content-Type': pictures[0].type };
    await cache.put('/share-test/picture', new Response(pictures[0], { headers }));
  }
  await cache.put('/share-test/result.json', new Response(JSON.stringify(result)));
  return Response.redirect('/share-test/index.html', 303);
}

self.addEventListener('fetch', (event) => {
  const { pathname } = new URL(event.request.url);
  if (event.request.method === 'POST' && pathname === '/share-test/receive') {
    event.respondWith(receive(event.request));
  }
});
