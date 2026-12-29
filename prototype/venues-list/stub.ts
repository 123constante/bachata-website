// Drawing only: nothing leaves the page. Every request is answered here with an empty list.
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
