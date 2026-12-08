import * as THREE from 'three';
import palette from './shaders/palette.glsl?raw';
import vertexShader from './shaders/terrain.vert?raw';
import fragmentShader from './shaders/terrain.frag?raw';

// Процедурная гора: высоты считаются в вершинном шейдере, CPU отдаёт только сетку.
export class Terrain {
  constructor(uniforms, q) {
    const seg = q.low ? 120 : 260;
    const geo = new THREE.PlaneGeometry(70, 130, seg, Math.round(seg * 1.85));
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -35);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: palette + fragmentShader,
      uniforms,
    }));
    this.mesh.frustumCulled = false;
  }

  // Высота глаз над осью кулуара. Шум там подавлен, поэтому хватает аналитической части формулы.
  static eyeAt(x, z) {
    return -z * 0.38 + Math.abs(x) * 0.22 + 2.2;
  }
}
