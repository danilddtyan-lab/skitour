uniform float uTime;
uniform vec2 uWind;
uniform float uPixelRatio;
uniform float uSize;
attribute vec3 aSeed;
varying float vAlpha;

const vec3 BOX = vec3(24.0, 16.0, 16.0);

void main() {
  vec3 p = position;
  p.y -= uTime * (0.35 + aSeed.x * 0.6);
  p.x += uTime * uWind.x * (0.6 + aSeed.y) + sin(uTime * (0.6 + aSeed.z) + aSeed.x * 6.283) * 0.35;
  p.z += cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283) * 0.25;
  p = mod(p + BOX * 0.5, BOX) - BOX * 0.5;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.4 + aSeed.z * 0.9) * uPixelRatio * (10.0 / -mv.z);
  vAlpha = (0.3 + 0.7 * smoothstep(-18.0, -6.0, mv.z)) * (1.0 - smoothstep(-3.0, -1.0, mv.z));
}
