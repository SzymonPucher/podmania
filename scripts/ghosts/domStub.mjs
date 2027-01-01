// TrackBuilder paints its textures on canvases. Headless runs only need the geometry, so every
// drawing call is a no-op.
const ctx = new Proxy(
  {},
  {
    get: (t, k) => (k in t ? t[k] : () => ctx),
    set: (t, k, v) => ((t[k] = v), true),
  }
);
globalThis.document ??= {
  createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }),
};
globalThis.window ??= globalThis;
