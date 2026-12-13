uniform float uAltitude;
uniform vec2 uPointer;
uniform vec2 uResolution;
varying vec2 vUv;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float noise(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash(i), hash(i + 1.0), f);
}
// Гребневый fbm: острые пики и пологие кулуары
float ridge(float x, float seed) {
  float h = 0.0, a = 0.5, fr = 1.0;
  for (int i = 0; i < 5; i++) {
    h += a * (1.0 - abs(noise(x * fr + seed) * 2.0 - 1.0));
    fr *= 2.07; a *= 0.48;
  }
  return h;
}

void main() {
  vec2 uv = vUv;
  float x = (uv.x - 0.5) * uResolution.x / uResolution.y;
  float t = uAltitude;

  // Сумерки -> альпенглоу -> ясное утро
  vec3 zenith = mix(vec3(0.03, 0.045, 0.12), vec3(0.16, 0.19, 0.38), smoothstep(0.0, 0.55, t));
  zenith = mix(zenith, vec3(0.24, 0.42, 0.74), smoothstep(0.55, 1.0, t));
  vec3 horizon = mix(vec3(0.11, 0.12, 0.24), vec3(0.95, 0.69, 0.65), smoothstep(0.05, 0.5, t));
  horizon = mix(horizon, vec3(0.74, 0.84, 0.95), smoothstep(0.6, 1.0, t));
  vec3 col = mix(horizon, zenith, pow(smoothstep(0.2, 1.0, uv.y), 0.8));

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float base = 0.40 - fi * 0.10 - t * (0.16 + fi * 0.07); // хребты тонут при наборе высоты
    float amp = 0.24 - fi * 0.045;
    float h = base + amp * ridge(x * (1.1 + fi * 0.85) + uPointer.x * 0.012 * (fi + 1.0) + fi * 7.3, fi * 13.0);
    float px = 1.5 / uResolution.y;
    float m = 1.0 - smoothstep(h - px, h + px, uv.y);
    vec3 rock = mix(vec3(0.05, 0.07, 0.15), vec3(0.80, 0.86, 0.95), smoothstep(0.15, 0.8, t));
    rock = mix(rock, horizon, 0.5 - fi * 0.2);                 // воздушная перспектива
    rock += (1.0 - smoothstep(0.0, 0.05, h - uv.y)) * 0.07 * smoothstep(0.2, 0.6, t); // свет на гребне
    col = mix(col, rock, m);
  }

  col = mix(col, horizon, (1.0 - smoothstep(0.0, 0.3, uv.y)) * 0.3);
  col += (hash(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - 0.5) / 255.0; // против бэндинга
  // Keep the detailed CSS skyline visible. The sky shader adds moving haze below it.
  gl_FragColor = vec4(col, .38*(1.0-smoothstep(0.03,0.36,uv.y)));
}
