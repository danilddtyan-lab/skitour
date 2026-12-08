import * as THREE from 'three';
import { Sky } from './Sky.js';
import { Snow } from './Snow.js';
import { Terrain } from './Terrain.js';
import { Camus } from './Camus.js';

export class Stage {
  constructor(canvas, q) {
    this.q = q;
    // Сглаживание даёт MSAA рендер-таргета сцены, у холста оно не нужно
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(q.dpr);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);

    this.uniforms = {
      uTime: { value: 0 },
      uAltitude: { value: 0 },
      uWind: { value: new THREE.Vector2(0.3, 0) },
      uPointer: { value: new THREE.Vector2() },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uPixelRatio: { value: q.dpr },
    };
    this.altitudeTarget = 0;
    this.pointerTarget = new THREE.Vector2();
    this.look = new THREE.Vector3();
    this.onFrame = null;

    // Расчёсывание ворса: позиция в долях экрана (y вверх) и смещение за кадр
    this.brush = new THREE.Vector2(0.5, 0.5);
    this.brushPrev = this.brush.clone();
    this.stroke = new THREE.Vector2();
    this.lastScroll = scrollY;
    this.back = 0;

    this.sky = new Sky(this.uniforms);
    this.snow = new Snow(this.uniforms, q);
    this.terrain = new Terrain(this.uniforms, q);
    this.camus = new Camus(this.uniforms, q);
    this.scene.add(this.sky.mesh, this.terrain.mesh, this.snow.points);

    this.clock = new THREE.Clock();
    this.resize();
    addEventListener('resize', () => this.resize());

    const move = (x, y) => {
      this.pointerTarget.set((x / innerWidth) * 2 - 1, -((y / innerHeight) * 2 - 1));
      this.brush.set(x / innerWidth, 1 - y / innerHeight);
    };
    addEventListener('pointermove', (e) => move(e.clientX, e.clientY), { passive: true });
    addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    addEventListener('touchstart', (e) => {
      move(e.touches[0].clientX, e.touches[0].clientY);
      this.brushPrev.copy(this.brush); // новое касание не должно чесать от старой точки
    }, { passive: true });
    document.addEventListener('visibilitychange', () => (this.paused = document.hidden));
  }

  setAltitude(p) { this.altitudeTarget = p; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.uniforms.uResolution.value.set(w, h);
    this.camus.resize(w, h, this.q.dpr);
  }

  compile() { return this.renderer.compileAsync(this.scene, this.camera); }

  warmup() {
    this.#tick();
    return new Promise((r) => requestAnimationFrame(r));
  }

  start() { this.renderer.setAnimationLoop(() => this.#tick()); }

  #tick() {
    if (this.paused) return;
    const dt = Math.min(this.clock.getDelta(), 1 / 30);
    const u = this.uniforms;
    const k = this.q.reduced ? 1 : 1 - Math.pow(0.001, dt); // сглаживание, не зависящее от fps
    u.uTime.value += dt * (this.q.reduced ? 0.35 : 1);
    u.uAltitude.value += (this.altitudeTarget - u.uAltitude.value) * k;
    u.uPointer.value.lerp(this.pointerTarget, this.q.reduced ? 0 : k * 0.4);
    u.uWind.value.x = 0.3 + u.uAltitude.value * 1.4; // выше — ветренее

    // Камера идёт по серпантину и смотрит вдоль лыжни: на разворотах взгляд сам переходит на другой борт.
    const a = u.uAltitude.value * 0.97;
    const p = u.uPointer.value;
    const cam = this.camera.position;
    this.terrain.eye(a, cam);
    this.terrain.eye(a + 0.035, this.look);
    cam.x += p.x * 0.5;
    cam.y += p.y * 0.3;
    this.look.x += p.x * 1.5;
    this.look.y -= 0.35;
    this.camera.lookAt(this.look);
    this.snow.points.position.set(cam.x, cam.y, cam.z - 10); // снегопад всегда вокруг зрителя

    // Страница — это камус: скролл вниз = шаг вперёд по ворсу, скролл вверх = откат, и ворс встаёт
    const dy = scrollY - this.lastScroll;
    this.lastScroll = scrollY;
    this.back += (THREE.MathUtils.clamp((-dy / innerHeight) * 25, 0, 1) - this.back) * k;
    this.stroke.set((this.brush.x - this.brushPrev.x) * (innerWidth / innerHeight), this.brush.y - this.brushPrev.y);
    this.brushPrev.copy(this.brush);

    this.renderer.setRenderTarget(this.camus.sceneRT);
    this.renderer.render(this.scene, this.camera);
    this.camus.update(this.renderer, {
      dt, pointer: this.brush, stroke: this.stroke, shift: dy / innerHeight, back: this.back, scroll: scrollY,
    });
    this.onFrame?.(u.uAltitude.value);
  }
}
