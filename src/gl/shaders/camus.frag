// Итоговый кадр: сцена горы, вытканная в ворс камуса.
uniform sampler2D uScene;
uniform sampler2D uNap;
uniform vec2 uResolution;
uniform float uScroll;
uniform float uBack;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 nap = texture2D(uNap, vUv).xy;
  float l = length(nap);
  vec2 dir = l > 0.001 ? nap / l : vec2(0.0, 1.0);
  // Ворс поднят, если расчёсан против подъёма, взъерошен или камус едет назад (скролл вверх)
  float raised = clamp(max(max(-dir.y, 1.0 - l), uBack), 0.0, 1.0);

  // Волокна привязаны к странице: ковёр едет со скроллом. Расчёсывание локально сдвигает ворсинки.
  vec2 p = vec2(vUv.x * uResolution.x, vUv.y * uResolution.y - uScroll) + (dir - vec2(0.0, 1.0)) * 24.0;
  float laid = vnoise(p * vec2(0.45, 0.035)) * 0.65 + vnoise(p * vec2(1.1, 0.09) + 17.0) * 0.35; // длинные штрихи
  float tips = vnoise(p * vec2(0.5, 0.45)) * 0.6 + vnoise(p * 1.3 + 5.0) * 0.4;                // торчащие кончики
  float strand = mix(laid, tips, raised);

  // Каждая ворсинка тянет цвет сцены вдоль себя
  vec3 col = texture2D(uScene, vUv + dir * (strand - 0.5) * 5.0 / uResolution).rgb;

  // Уложенный ворс блестит анизотропно, поднятый показывает тени между ворсинками
  float sheen = pow(max(dot(dir, normalize(vec2(-0.35, 1.0))), 0.0), 8.0) * (1.0 - raised);
  col *= mix(0.86, 1.06, strand);
  col += sheen * strand * 0.07;
  col *= 1.0 - raised * 0.3 * (1.0 - strand);
  gl_FragColor = vec4(col, 1.0);
}
