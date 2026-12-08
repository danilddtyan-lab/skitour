import * as THREE from 'three';
import { Sky } from './Sky.js';
import { Snow } from './Snow.js';
import { Terrain } from './Terrain.js';

export class Stage {
  constructor(canvas, q) {
    this.q = q;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !q.low, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(q.dpr);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
    this.camera.position.set(0, 0, 10);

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

    this.sky = new Sky(this.uniforms);
    this.snow = new Snow(this.uniforms, q);
    this.terrain = new Terrain(this.uniforms, q);
    this.scene.add(this.sky.mesh, this.terrain.mesh, this.snow.points);

    this.clock = new THREE.Clock();
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => {
      this.pointerTarget.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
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
  }

  compile() { return this.renderer.compileAsync(this.scene, this.camera); }

  warmup() {
    this.renderer.render(this.scene, this.camera);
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

    // Скролл = путь вверх по кулуару; лёгкая змейка предвещает серпантин.
    const a = u.uAltitude.value;
    const z = 18 - a * 82;
    const x = Math.sin(a * Math.PI * 5) * 1.4;
    const p = u.uPointer.value;
    const cam = this.camera.position;
    cam.set(x + p.x * 0.6, Terrain.eyeAt(x, z) + p.y * 0.3, z);
    this.look.set(x * 0.5 + p.x * 2, Terrain.eyeAt(0, z - 12) - 0.6, z - 12);
    this.camera.lookAt(this.look);
    this.snow.points.position.set(cam.x, cam.y, cam.z - 10); // снегопад всегда вокруг зрителя

    this.renderer.render(this.scene, this.camera);
    this.onFrame?.(u.uAltitude.value);
  }
}
