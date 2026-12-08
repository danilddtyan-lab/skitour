// Единая точка решений о качестве: всё, что зависит от устройства, читается отсюда.
export function detectQuality() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const low = coarse || cores <= 4 || Math.min(innerWidth, innerHeight) < 520;
  return {
    reduced,
    low,
    dpr: Math.min(devicePixelRatio || 1, low ? 1.5 : 2),
    flakes: reduced ? 1500 : low ? 4000 : 12000,
  };
}
