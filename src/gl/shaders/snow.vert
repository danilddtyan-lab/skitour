uniform float uTime;
uniform float uSpray;
uniform vec2 uWind;
uniform float uPixelRatio;
uniform float uSize;
attribute vec3 aSeed;
varying float vAlpha;

const vec3 BOX = vec3(24.0, 16.0, 16.0);

void main() {
  vec3 p = position;
  p.y -= uTime * (0.35 + aSeed.x * 0.6);
  p.x += uWind.x * (0.6 + aSeed.y) + sin(uTime * (0.6 + aSeed.z) + aSeed.x * 6.283) * 0.35;
  p.z += uWind.y*(.65+aSeed.z) + cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283) * 0.25;
  p = mod(p + BOX * 0.5, BOX) - BOX * 0.5;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.0+1.3*uSpray)*uSize * (0.4 + aSeed.z * 0.9) * uPixelRatio * (10.0 / max(-mv.z,.7));
  vAlpha = (0.45+0.5*uSpray)*(0.3 + 0.7 * smoothstep(-18.0, -6.0, mv.z)) * (1.0 - smoothstep(-3.0, -1.0, mv.z));
}
