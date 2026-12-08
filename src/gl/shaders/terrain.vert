varying vec3 vWorld;
varying vec3 vNormal;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}
float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
// Гребневый fbm с поворотом октав: острые рёбра, без сеточных артефактов
float ridged(vec2 p) {
  float h = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { float n = 1.0 - abs(gnoise(p)); h += a * n * n; p = m * p; a *= 0.5; }
  return h;
}
// Склон растёт от зрителя (-z). По оси x = 0 — гладкий кулуар, по которому идёт лыжня.
// Та же формула без шума продублирована в Terrain.eyeAt() — менять синхронно.
float height(vec2 p) {
  float couloir = exp(-p.x * p.x / 40.0);
  return -p.y * 0.38 + abs(p.x) * 0.22 + ridged(p * 0.07) * 7.0 * (1.0 - 0.85 * couloir) - couloir * 1.2;
}

void main() {
  vec3 p = position;
  p.y = height(p.xz);
  const float e = 0.15;
  vNormal = normalize(vec3(
    height(p.xz - vec2(e, 0.0)) - height(p.xz + vec2(e, 0.0)),
    2.0 * e,
    height(p.xz - vec2(0.0, e)) - height(p.xz + vec2(0.0, e))));
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
