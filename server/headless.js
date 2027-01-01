// Lets the game's modules run without a browser: 'three' comes from vendor/, and the few things of a page that they ask for while building a level do nothing.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
const three = pathToFileURL(path.join(ROOT, 'vendor', 'three.module.min.js')).href, ours = ['js', 'vendor'].map(d => pathToFileURL(path.join(ROOT, d)).href + '/');
registerHooks({
  resolve: (name, context, next) => name === 'three' ? { url: three, shortCircuit: true } : next(name, context),
  load: (url, context, next) => next(url, ours.some(o => url.startsWith(o)) ? { ...context, format: 'module' } : context), // no package.json marks these folders as modules
});

/** Stand-in for a canvas. Pictures are not needed here, only collisions, so nothing is drawn and a picture is one dot. */
function canvas() {
  const c = { width: 1, height: 1, style: {}, dataset: {}, addEventListener() {}, append() {}, remove() {}, toDataURL: () => '' };
  const image = (w, h) => ({ data: new Uint8ClampedArray(4 * Math.max(1, w) * Math.max(1, h)), width: w, height: h }), known = { canvas: c, createImageData: image, getImageData: (x, y, w, h) => image(w, h), measureText: () => ({ width: 10 }) }, nothing = () => {}, ramp = () => ({ addColorStop: nothing });
  const g = new Proxy(known, { get: (t, k) => k in t ? t[k] : typeof k === 'string' && k.startsWith('create') ? ramp : nothing, set: (t, k, v) => { t[k] = v; return true; } }); c.getContext = () => g; return c;
}
globalThis.document = { createElement: canvas, createElementNS: canvas, getElementById: () => null, addEventListener() {}, body: canvas() };
globalThis.window = globalThis.self = globalThis; globalThis.addEventListener ??= () => {};
