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
    terrainSegments: low ? 58 : 132,
    flakes: reduced ? 1500 : low ? 4000 : 12000,
  };
}

// A single, one-way adjustment prevents frame-rate oscillations on slower GPUs.
export function lowerResolution(q,framesPerSecond) {
  if(framesPerSecond >= 32 || q.adjusted || q.reduced) return false;
  q.adjusted = true;
  q.low = true;
  q.dpr = Math.min(1,q.dpr*.75);
  q.flakes = Math.min(1800,q.flakes);
  return true;
}
