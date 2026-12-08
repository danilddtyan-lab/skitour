// Плюш камуса: каждая ворсинка — отрезок от корня в своей ячейке, наклонённый по полю ворса.
// Освещение Kajiya-Kay: уложенный по ворсу плюш блестит, перевёрнутый темнеет, поднятый показывает основу.
uniform sampler2D uNap;
uniform float uDpr;
uniform float uScroll;
uniform float uBack;
varying vec2 vUv;

const vec3 PLUSH = vec3(1.0, 0.43, 0.08);    // оранжевый нейлон
const vec3 ROOT = vec3(0.47, 0.14, 0.035);    // затенённое основание ворса
const vec3 BACKING = vec3(0.14, 0.045, 0.012); // тканая основа между ворсинками
const float CELL = 3.0;                       // шаг ворсинок, CSS px
const float LEN = FIBER_LENGTH;                       // длина уложенной ворсинки, CSS px

vec3 hash3(vec2 p) {
  vec3 q = vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)));
  return fract(sin(q) * 43758.5453);
}

void main() {
  vec2 nap = texture2D(uNap, vUv).xy;
  float lay = clamp(length(nap), 0.0, 1.0);
  vec2 dir = lay > 0.001 ? nap / lay : vec2(0.0, -1.0);
  float lean = 0.9 * lay * (1.0 - 0.7 * uBack);

  vec2 p = gl_FragCoord.xy / uDpr - vec2(0.0, uScroll); // координаты ткани: ворс едет со страницей
  float aa = 0.7 / uDpr;
  vec2 c0 = floor((p - dir * LEN * lean * 0.5) / CELL); // ищем корни выше по ворсу

  float bestZ = -1.0, cover = 0.0;
  vec4 hit = vec4(0.0); // t вдоль ворсинки, расстояние/толщина, оттенок, покрытие
  vec2 fdir = dir;
  for (int j = -RADIUS; j <= RADIUS; j++) {
    for (int i = -RADIUS; i <= RADIUS; i++) {
      vec2 cell = c0 + vec2(i, j);
      vec3 r = hash3(cell);
      float a = (r.z - 0.5) * 0.55;
      vec2 fd = mat2(cos(a), sin(a), -sin(a), cos(a)) * dir;
      float len = LEN * lean * (0.7 + 0.65 * r.x) + 1.25;
      vec2 ap = p - (cell + r.xy) * CELL;
      float t = clamp(dot(ap, fd) / len, 0.0, 1.0);
      vec2 side = vec2(-fd.y, fd.x);
      float curl = (r.z - 0.5) * 2.0 * t * t * lean;
      float w = mix(1.15, 0.48, t) * (0.85 + 0.34 * r.y);
      float d = length(ap - fd * t * len - side * curl);
      float cov = 1.0 - smoothstep(w - aa, w + aa, d);
      float z = t + r.z * 0.35; // кончик лежит поверх чужих корней
      cover = max(cover, cov);
      if ((cov > 0.5 && z > bestZ) || (bestZ < 0.0 && cov > hit.w)) {
        if (cov > 0.5) bestZ = z;
        hit = vec4(t, d / w, r.y, cov);
        fdir = fd;
      }
    }
  }

  vec3 T = normalize(vec3(fdir * lean, sqrt(1.0 - lean * lean) + 0.05));
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float TL = dot(T, L), TH = dot(T, H);
  float diff = sqrt(max(1.0 - TL * TL, 0.0));
  float spec = pow(sqrt(max(1.0 - TH * TH, 0.0)), 30.0);
  float alongGrain = smoothstep(-0.85, 0.8, dot(fdir, vec2(0.0, -1.0)));
  float sheen = mix(0.28, 1.0, alongGrain) * (0.5 + 0.5 * lay);
  float round = sqrt(max(1.0 - hit.y * hit.y, 0.0)); // ворсинка — цилиндр, середина светлее краёв

  vec3 fiber = mix(ROOT, PLUSH, smoothstep(0.0, 0.8, max(hit.x, 1.0 - lean))) * (0.85 + 0.3 * hit.z);
  vec3 col = fiber * (0.73 + 0.36 * diff) * (0.69 + 0.31 * round) * mix(0.78, 1.12, alongGrain)
      + vec3(1.0, 0.75, 0.40) * spec * 0.27 * round * sheen;
  vec2 yarn = sin(p * vec2(2.02, 1.39));
  float weave = (yarn.x * yarn.y + 1.0) * 0.5;
  vec3 bed = mix(BACKING, ROOT * 0.94, 0.38 + 0.17 * weave + 0.27 * lay);
  col = mix(bed, col, cover);
  col *= 0.82 + 0.28 * (1.0 - smoothstep(0.0, 1.5, length(vUv - vec2(0.15, 1.0)))); // свет лампы сверху слева
  col += (hash3(gl_FragCoord.xy).x - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
