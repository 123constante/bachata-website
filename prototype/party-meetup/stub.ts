// Mockup only: nothing leaves the page. Every request gets an empty list.
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
export {};
