// Общая палитра неба и тумана: небо и рельеф берут цвет из одного места.
vec3 palZenith(float t) {
  vec3 c = mix(vec3(0.03, 0.045, 0.12), vec3(0.16, 0.19, 0.38), smoothstep(0.0, 0.55, t));
  return mix(c, vec3(0.24, 0.42, 0.74), smoothstep(0.55, 1.0, t));
}
vec3 palHorizon(float t) {
  vec3 c = mix(vec3(0.11, 0.12, 0.24), vec3(0.95, 0.69, 0.65), smoothstep(0.05, 0.5, t));
  return mix(c, vec3(0.74, 0.84, 0.95), smoothstep(0.6, 1.0, t));
}
