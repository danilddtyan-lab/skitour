// Поле направления ворса (ping-pong). xy — куда лежит ворс, длина — насколько он уложен.
uniform sampler2D uPrev;
uniform vec2 uPointer;
uniform vec2 uStroke;
uniform float uRelax;
uniform float uShift;
uniform float uAspect;
varying vec2 vUv;

const vec2 GRAIN = vec2(0.0, 1.0); // ворс уложен к вершине: вверх скользит, вниз держит

void main() {
  vec2 nap = texture2D(uPrev, vUv - vec2(0.0, uShift)).xy; // следы расчёсывания едут вместе со страницей
  nap = mix(nap, GRAIN, uRelax);                           // ворс сам ложится обратно
  vec2 d = (vUv - uPointer) * vec2(uAspect, 1.0);
  nap += uStroke * 60.0 * exp(-dot(d, d) / 0.003);
  float l = length(nap);
  gl_FragColor = vec4(l > 1.0 ? nap / l : nap, 0.0, 1.0);
}
