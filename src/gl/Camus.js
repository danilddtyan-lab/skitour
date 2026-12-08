import * as THREE from 'three';
import quadVert from './shaders/quad.vert?raw';
import napFrag from './shaders/nap.frag?raw';
import camusFrag from './shaders/camus.frag?raw';

// Весь сайт лежит на камусе. Сцена рендерится в sceneRT и вткана в ворс.
// Направление ворса — поле в паре half-float текстур: курсор расчёсывает, ворс сам ложится к вершине.
export class Camus {
  constructor(uniforms, q) {
    const n = q.low ? 128 : 256;
    const napOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.nap = [new THREE.WebGLRenderTarget(n, n, napOpts), new THREE.WebGLRenderTarget(n, n, napOpts)];
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { samples: q.low ? 0 : 4 });

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.quad);

    this.napMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: napFrag,
      uniforms: {
        uPrev: { value: null },
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uStroke: { value: new THREE.Vector2() },
        uRelax: { value: 0 },
        uShift: { value: 0 },
        uAspect: { value: 1 },
      },
    });
    this.outMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: camusFrag,
      uniforms: {
        uScene: { value: this.sceneRT.texture },
        uNap: { value: null },
        uResolution: uniforms.uResolution,
        uScroll: { value: 0 },
        uBack: { value: 0 },
      },
    });
  }

  resize(w, h, dpr) {
    this.sceneRT.setSize(Math.round(w * dpr), Math.round(h * dpr));
    this.napMat.uniforms.uAspect.value = w / h;
  }

  // stroke — смещение курсора за кадр в высотах экрана; shift — сдвиг страницы за кадр в долях экрана
  update(renderer, { dt, pointer, stroke, shift, back, scroll }) {
    const u = this.napMat.uniforms;
    u.uPrev.value = this.nap[0].texture;
    u.uPointer.value.copy(pointer);
    u.uStroke.value.copy(stroke);
    u.uRelax.value = 1 - Math.pow(0.5, dt); // взъерошенность уходит вдвое за секунду
    u.uShift.value = shift;
    this.#pass(renderer, this.napMat, this.nap[1]);
    this.nap.reverse();

    const o = this.outMat.uniforms;
    o.uNap.value = this.nap[0].texture;
    o.uScroll.value = scroll;
    o.uBack.value = back;
    this.#pass(renderer, this.outMat, null);
  }

  #pass(renderer, material, target) {
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}
