// @vercel/functions@4.0.8 omits "types" inside its package.json "exports" map,
// which causes TS2307 under moduleResolution: "NodeNext".
declare module '@vercel/functions' {
  export function waitUntil(promise: Promise<unknown>): void;
}
