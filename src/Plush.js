import * as THREE from 'three';
import quadVert from './shaders/quad.vert?raw';
import napFrag from './shaders/nap.frag?raw';
import plushFrag from './shaders/plush.frag?raw';

// Ворс камуса во весь экран. Поле направления ворса живёт в паре half-float текстур (ping-pong):
// курсор и палец его расчёсывают, скролл сдвигает вместе со страницей, ворс медленно ложится обратно к пятке.
export class Plush {
  constructor(canvas, { dpr, low }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(dpr);

    const n = low ? 160 : 320;
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.nap = [new THREE.WebGLRenderTarget(n, n, opts), new THREE.WebGLRenderTarget(n, n, opts)];

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.quad);

    this.napMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: napFrag,
      uniforms: {
        uPrev: { value: null }, uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uStroke: { value: new THREE.Vector2() },
        uRelax: { value: 0 }, uShift: { value: 0 }, uAspect: { value: 1 },
      },
    });
    this.plushMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: plushFrag,
      uniforms: { uNap: { value: null }, uDpr: { value: dpr }, uScroll: { value: 0 }, uBack: { value: 0 } },
    });

    this.brush = new THREE.Vector2(0.5, 0.5);
    this.prev = this.brush.clone();
    this.stroke = new THREE.Vector2();
    this.lastScroll = scrollY;
    this.back = 0;
    this.age = 0;
    this.clock = new THREE.Clock();

    const move = (x, y) => this.brush.set(x / innerWidth, 1 - y / innerHeight);
    addEventListener('pointermove', (e) => move(e.clientX, e.clientY), { passive: true });
    addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    addEventListener('touchstart', (e) => {
      move(e.touches[0].clientX, e.touches[0].clientY);
      this.prev.copy(this.brush); // новое касание не чешет от старой точки
    }, { passive: true });
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (this.paused = document.hidden));
    this.resize();
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.napMat.uniforms.uAspect.value = innerWidth / innerHeight;
  }

  start() { this.renderer.setAnimationLoop(() => this.#tick()); }

  #tick() {
    if (this.paused) return;
    const dt = Math.min(this.clock.getDelta(), 1 / 30);
    this.age += dt;

    // Скролл вниз — камус едет вперёд по ворсу; скролл вверх — откат, ворс встаёт и держит
    const dy = scrollY - this.lastScroll;
    this.lastScroll = scrollY;
    this.back += (THREE.MathUtils.clamp((-dy / innerHeight) * 25, 0, 1) - this.back) * (1 - Math.pow(0.002, dt));
    this.stroke.set((this.brush.x - this.prev.x) * (innerWidth / innerHeight), this.brush.y - this.prev.y);
    this.prev.copy(this.brush);

    const u = this.napMat.uniforms;
    u.uPrev.value = this.nap[0].texture;
    u.uPointer.value.copy(this.brush);
    u.uStroke.value.copy(this.stroke);
    // Сначала взъерошенный ворс быстро укладывается, потом следы расчёсывания живут несколько секунд
    u.uRelax.value = 1 - Math.pow(0.5, dt / (this.age < 2 ? 0.5 : 5));
    u.uShift.value = dy / innerHeight;
    this.#pass(this.napMat, this.nap[1]);
    this.nap.reverse();

    const p = this.plushMat.uniforms;
    p.uNap.value = this.nap[0].texture;
    p.uScroll.value = scrollY;
    p.uBack.value = this.back;
    this.#pass(this.plushMat, null);
  }

  #pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }
}
