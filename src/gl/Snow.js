import * as THREE from 'three';
import vertexShader from './shaders/snow.vert?raw';
import fragmentShader from './shaders/snow.frag?raw';

// Снег целиком на GPU: CPU раздаёт только стартовые позиции и сиды.
export class Snow {
  constructor(uniforms, q) {
    const n = q.flakes;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) {
      pos[i] = (Math.random() - 0.5) * 24;
      pos[i + 1] = (Math.random() - 0.5) * 16;
      pos[i + 2] = (Math.random() - 0.5) * 16;
      seed[i] = Math.random(); seed[i + 1] = Math.random(); seed[i + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...uniforms, uSize: { value: q.low ? 2.6 : 2.2 } },
      transparent: true,
      depthWrite: false,
    }));
    this.points.frustumCulled = false;
  }
}
