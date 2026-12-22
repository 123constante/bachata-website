// SPIKE: sharp is a native (libvips) module and cannot load in workerd. The
// Workers build aliases "sharp" here so every other route can be tested; any
// share-card call fails loudly instead of taking the whole worker down.
function sharp(): never {
  throw new Error("sharp is not available on Cloudflare Workers (spike stub)");
}
export default sharp;
