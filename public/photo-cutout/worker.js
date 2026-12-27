/* Background removal for a profile photo, on the phone (src/lib/photoCutout.ts starts it).
 * A CLASSIC worker on purpose: MediaPipe loads its wasm glue with importScripts, which a module
 * worker does not have. Same-origin paths only: the site's CSP blocks other hosts.
 * In: { photo: Blob }. Out: { type: 'ready' } once the model is loaded, then
 * { type: 'done', photo: Blob | null } (null = almost nothing left), or { type: 'failed' }. */
'use strict';

var BUNDLE = '/mediapipe/0.10.14/vision_bundle.mjs';
var WASM = '/mediapipe/0.10.14/wasm';
var MODEL = '/mediapipe/models/selfie_multiclass_256x256.tflite';
var ORANGE = '#ffa600';
var SEGMENT_MAX = 512; // longest side the model looks at
var OUT_MAX = 1024; // longest side of the finished photo
var QUALITY = 0.86; // the uploader's own JPEG quality (cropModel OUTPUT_QUALITY)
var RAMP_LOW = 0.25; // person confidence at or under this is fully see-through...
var RAMP_HIGH = 0.75; // ...and at or over this fully solid; soft in between
var SOLID = 128; // alpha from which a pixel counts as person
var REGION_SHARE = 0.2; // a second person is kept from this share of the biggest region
var MIN_KEPT = 0.03; // less of the picture than this = no cut-out

/** The size of a w x h picture shrunk (never grown) to `max` on its longest side. */
function fit(w, h, max) {
  var k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Background confidence (0..1 per pixel) to person alpha (0..255), with a soft edge. */
function alphaFrom(background) {
  var alpha = new Uint8ClampedArray(background.length);
  for (var i = 0; i < background.length; i += 1) {
    alpha[i] = Math.round(((1 - background[i] - RAMP_LOW) / (RAMP_HIGH - RAMP_LOW)) * 255);
  }
  return alpha;
}

/** Marks everything joined to `start` with `id`, through unmarked pixels of at least `least` alpha. Returns how many. */
function flood(alpha, w, h, marks, stack, start, id, least) {
  var top = 0;
  var size = 0;
  function visit(p) {
    if (marks[p] === 0 && alpha[p] >= least) {
      marks[p] = id;
      size += 1;
      stack[top] = p;
      top += 1;
    }
  }
  visit(start);
  if (size === 0) stack[top++] = start; // already marked: spread from it
  while (top > 0) {
    top -= 1;
    var p = stack[top];
    var x = p % w;
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < w * (h - 1)) visit(p + w);
  }
  return size;
}

/** Clears the specks, in place: keeps the biggest solid region, every other one of at least REGION_SHARE
 * of it, and their soft edges. Returns the share of the picture that is solid person. */
function dropSpecks(alpha, w, h) {
  var marks = new Int32Array(alpha.length);
  var stack = new Int32Array(alpha.length + 1);
  var sizes = [0];
  var firsts = [0];
  var i;
  for (i = 0; i < alpha.length; i += 1) {
    if (marks[i] === 0 && alpha[i] >= SOLID) {
      firsts.push(i);
      sizes.push(flood(alpha, w, h, marks, stack, i, sizes.length, SOLID));
    }
  }
  var biggest = 0;
  for (i = 1; i < sizes.length; i += 1) biggest = Math.max(biggest, sizes[i]);
  var keep = sizes.map(function (size) { return size > 0 && size >= biggest * REGION_SHARE; });
  var solid = 0;
  for (i = 1; i < sizes.length; i += 1) if (keep[i]) solid += sizes[i];
  // The soft edge belongs to the kept region it touches; the edge of a speck goes with the speck.
  for (i = 0; i < alpha.length; i += 1) {
    if (marks[i] > 0 && marks[i] < sizes.length && keep[marks[i]] && touchesSoft(alpha, w, marks, i)) {
      flood(alpha, w, h, marks, stack, i, sizes.length, 1);
    }
  }
  for (i = 0; i < alpha.length; i += 1) {
    if (marks[i] !== sizes.length && !keep[marks[i]]) alpha[i] = 0;
  }
  return solid / alpha.length;
}

function touchesSoft(alpha, w, marks, p) {
  var x = p % w;
  return (x > 0 && marks[p - 1] === 0 && alpha[p - 1] > 0)
    || (x < w - 1 && marks[p + 1] === 0 && alpha[p + 1] > 0)
    || (p >= w && marks[p - w] === 0 && alpha[p - w] > 0)
    || (p + w < alpha.length && marks[p + w] === 0 && alpha[p + w] > 0);
}

function canvas(w, h, options) {
  var el = new OffscreenCanvas(w, h);
  var ctx = el.getContext('2d', options);
  if (!ctx) throw new Error('no canvas');
  return { el: el, ctx: ctx };
}

async function loadSegmenter() {
  var mp = await import(BUNDLE);
  var files = await mp.FilesetResolver.forVisionTasks(WASM);
  function make(delegate) {
    return mp.ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: delegate },
      // Ours, not MediaPipe's pick: for Chrome on an iPhone and Safari before 17 it asks `document` for one,
      // which a worker does not have.
      canvas: new OffscreenCanvas(1, 1),
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  }
  try {
    return await make('CPU');
  } catch (_) {
    return make('GPU');
  }
}

async function cut(segmenter, photo) {
  var bmp = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  var small = fit(bmp.width, bmp.height, SEGMENT_MAX);
  var look = canvas(small.w, small.h, { willReadFrequently: true });
  look.ctx.drawImage(bmp, 0, 0, small.w, small.h);
  var masks = segmenter.segment(look.ctx.getImageData(0, 0, small.w, small.h)).confidenceMasks;
  var mask = masks && masks[0]; // class 0 = background; hair, skin, clothes and things worn follow
  if (!mask) throw new Error('no mask');
  var w = mask.width;
  var h = mask.height;
  var alpha = alphaFrom(mask.getAsFloat32Array());
  if (alpha.length !== w * h) throw new Error('odd mask');
  if (dropSpecks(alpha, w, h) < MIN_KEPT) return null;

  var stencil = canvas(w, h);
  var pixels = stencil.ctx.createImageData(w, h);
  for (var i = 0; i < alpha.length; i += 1) pixels.data[i * 4 + 3] = alpha[i];
  stencil.ctx.putImageData(pixels, 0, 0);

  var size = fit(bmp.width, bmp.height, OUT_MAX);
  var out = canvas(size.w, size.h);
  out.ctx.imageSmoothingQuality = 'high';
  out.ctx.drawImage(bmp, 0, 0, size.w, size.h);
  out.ctx.globalCompositeOperation = 'destination-in';
  out.ctx.drawImage(stencil.el, 0, 0, size.w, size.h);
  out.ctx.globalCompositeOperation = 'destination-over';
  out.ctx.fillStyle = ORANGE;
  out.ctx.fillRect(0, 0, size.w, size.h);
  return out.el.convertToBlob({ type: 'image/jpeg', quality: QUALITY });
}

self.onmessage = async function (e) {
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('too old'); // before the 16 MB download
    var segmenter = await loadSegmenter();
    self.postMessage({ type: 'ready' });
    self.postMessage({ type: 'done', photo: await cut(segmenter, e.data.photo) });
  } catch (_) {
    self.postMessage({ type: 'failed' });
  }
};
