// node-healthz's own library version, stamped into JSON and the HTML dashboard
// as a provenance marker. It is NOT the application's version.
//
// `__HEALTHZ_VERSION__` is inlined at build time by esbuild `--define` (see the
// `build` script in package.json). In the ts-node/test path the define isn't
// applied, so the `typeof` guard falls back to reading our own package.json.
declare const __HEALTHZ_VERSION__: string | undefined

export const libVersion: string =
  typeof __HEALTHZ_VERSION__ !== 'undefined'
    ? __HEALTHZ_VERSION__
    : require('../package.json').version
