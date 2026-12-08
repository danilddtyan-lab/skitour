uniform float uAltitude;
varying vec3 vWorld;
varying vec3 vNormal;

uniform vec2 uTrack[TRACK_N];

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }

// Ближайшее место лыжни: x — расстояние до оси, y — смещение со знаком, z — путь вдоль трека
vec3 trackCoord(vec2 p) {
  vec3 best = vec3(1e3, 0.0, 0.0);
  for (int i = 0; i < TRACK_N - 1; i++) {
    vec2 a = uTrack[i], ab = uTrack[i + 1] - a, ap = p - a;
    float len = length(ab);
    vec2 n = ab / len;
    float h = clamp(dot(ap, n), 0.0, len);
    float d = length(ap - n * h);
    if (d < best.x) best = vec3(d, n.x * ap.y - n.y * ap.x, h + float(i) * len);
  }
  return best;
}

void main() {
  float t = uAltitude;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(vec3(0.55, mix(0.04, 0.55, smoothstep(0.2, 1.0, t)), -0.7)); // солнце встаёт с высотой

  // Wrap-освещение: снег пропускает свет, тени не бывают чёрными
  float wrap = max((dot(N, L) + 0.35) / 1.35, 0.0);
  vec3 shade = mix(vec3(0.06, 0.08, 0.2), vec3(0.42, 0.56, 0.78), smoothstep(0.3, 1.0, t));
  vec3 lit = mix(vec3(0.22, 0.26, 0.45), vec3(1.0, 0.74, 0.68), smoothstep(0.15, 0.5, t)); // альпенглоу
  lit = mix(lit, vec3(1.0, 0.98, 0.95), smoothstep(0.6, 1.0, t));
  vec3 col = mix(shade, lit, wrap) + palZenith(t) * 0.25 * max(N.y, 0.0);

  // Лыжня: утоптанная траншея, две колеи, лунки от палок. Мелкие детали гаснут вдали — без муара.
  if (abs(vWorld.x) < 4.5) {
    vec3 tc = trackCoord(vWorld.xz);
    float far = smoothstep(5.0, 16.0, length(cameraPosition - vWorld));
    float trench = 1.0 - smoothstep(0.22, 0.38, tc.x);
    float grooves = (1.0 - smoothstep(0.015, 0.045, abs(abs(tc.y) - 0.12))) * trench;
    float holes = 1.0 - smoothstep(0.035, 0.06, length(vec2(abs(tc.y) - 0.5, fract(tc.z / 1.15) - 0.5)));
    col = mix(col, mix(shade, col, 0.55), trench * 0.55);
    col = mix(col, shade * 0.8, (grooves + holes * 0.8) * (1.0 - far));
  }

  // Искры снежных кристаллов — только когда есть солнце
  float spark = step(0.985, hash(floor(vWorld.xz * 28.0)));
  col += spark * pow(max(dot(reflect(-L, N), V), 0.0), 12.0) * smoothstep(0.25, 0.6, t) * 1.5;

  // Налобник: до рассвета видно только снег у ног
  float d = length(cameraPosition - vWorld);
  col += vec3(0.9, 0.92, 1.0) * exp(-d * 0.35) * (1.0 - smoothstep(0.0, 0.3, t)) * 0.6;

  col = mix(col, palHorizon(t), 1.0 - exp(-d * mix(0.03, 0.012, t))); // туман редеет к утру
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
