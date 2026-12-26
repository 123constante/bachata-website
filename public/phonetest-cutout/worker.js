// Throwaway phone test: the person cut-out inside a web worker. Never merged.
// One file for both worker kinds, so no static import or export.
'use strict';

const BASE = '/mediapipe/0.10.14';
const MODEL = '/mediapipe/models/selfie_multiclass_256x256.tflite';

function say(type, data, transfer) {
  self.postMessage(Object.assign({ type: type }, data), transfer || []);
}

function fail(what, err) {
  say('error', { what: what, name: (err && err.name) || 'Error', message: String((err && err.message) || err) });
}

// MediaPipe loads its wasm glue with importScripts(), which throws in a module
// worker. There, load it by hand: same-origin sync request, then global eval.
function patchModuleWorker() {
  try {
    self.importScripts();
    return 'classic';
  } catch (e) {
    self.importScripts = (url) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send();
      if (xhr.status !== 200) throw new Error('HTTP ' + xhr.status + ' for ' + url);
      (0, eval)(xhr.responseText);
    };
    return 'module';
  }
}

async function loadModel() {
  const res = await fetch(MODEL);
  const type = res.headers.get('content-type') || '';
  if (!res.ok || type.indexOf('text/html') !== -1) {
    throw new Error('the model file is not on this server (HTTP ' + res.status + '): ' + MODEL);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function segmentWith(delegate, mp, fileset, model, bitmap) {
  let t = performance.now();
  const options = {
    baseOptions: { modelAssetBuffer: model.slice(), delegate: delegate },
    runningMode: 'IMAGE',
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  };
  // Without this MediaPipe may ask for document.createElement, which a worker lacks.
  if (typeof OffscreenCanvas !== 'undefined') options.canvas = new OffscreenCanvas(1, 1);
  const segmenter = await mp.ImageSegmenter.createFromOptions(fileset, options);
  try {
    say('stage', { stage: 'model loaded', ms: performance.now() - t });
    t = performance.now();
    const result = segmenter.segment(bitmap);
    try {
      const mask = result.categoryMask;
      if (!mask) throw new Error('no category mask came back');
      const out = { mask: mask.getAsUint8Array().slice(), width: mask.width, height: mask.height };
      say('stage', { stage: 'segmented', ms: performance.now() - t });
      return out;
    } finally {
      result.close();
    }
  } finally {
    segmenter.close();
  }
}

async function run(bitmap) {
  const start = performance.now();
  let step = 'start';
  try {
    say('log', { text: 'worker running as: ' + patchModuleWorker() });
    say('log', { text: 'OffscreenCanvas in worker: ' + (typeof OffscreenCanvas !== 'undefined' ? 'yes' : 'NO') });

    step = 'bundle load';
    let t = performance.now();
    const mp = await import(BASE + '/vision_bundle.mjs');
    const fileset = await mp.FilesetResolver.forVisionTasks(BASE + '/wasm');
    say('stage', { stage: 'bundle loaded', ms: performance.now() - t });

    step = 'model download';
    t = performance.now();
    const model = await loadModel();
    say('log', { text: 'model downloaded: ' + model.length + ' bytes in ' + Math.round(performance.now() - t) + ' ms' });

    let out = null;
    let ran = '';
    for (const delegate of ['GPU', 'CPU']) {
      step = delegate + ' model load or segment';
      say('log', { text: 'trying delegate ' + delegate });
      try {
        out = await segmentWith(delegate, mp, fileset, model, bitmap);
        ran = delegate;
        break;
      } catch (err) {
        fail(step, err);
      }
    }
    if (!out) return say('failed', {});
    say('log', { text: 'delegate that ran: ' + ran });
    say('done', { mask: out.mask, width: out.width, height: out.height, ms: performance.now() - start }, [out.mask.buffer]);
  } catch (err) {
    fail(step, err);
    say('failed', {});
  } finally {
    bitmap.close();
  }
}

self.onmessage = (e) => run(e.data.bitmap);
