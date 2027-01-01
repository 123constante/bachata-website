// Drawing only: every server call answers empty.
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
