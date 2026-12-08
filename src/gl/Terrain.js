import * as THREE from 'three';
import palette from './shaders/palette.glsl?raw';
import vertexShader from './shaders/terrain.vert?raw';
import fragmentShader from './shaders/terrain.frag?raw';

export const TURNS = 10;      // разворотов серпантина от парковки до вершины
const SAMPLES = 40;          // точек лыжни, передаваемых в шейдер

// Процедурная гора и серпантин по ней. Высоты считаются в вершинном шейдере,
// лыжня рисуется во фрагментном по расстоянию до ломаной uTrack.
export class Terrain {
  constructor(uniforms, q) {
    const pts = [];
    for (let i = 0; i <= TURNS + 1; i++) {
      const x = i === 0 ? 0 : i % 2 ? -2.6 : 2.6; // развороты чередуются по бортам кулуара
      pts.push(new THREE.Vector3(x, 0, 20 - i * 7.8));
    }
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const track = this.curve.getSpacedPoints(SAMPLES - 1).map((p) => new THREE.Vector2(p.x, p.z));

    const seg = q.low ? 120 : 260;
    const geo = new THREE.PlaneGeometry(70, 130, seg, Math.round(seg * 1.85));
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -35);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: palette + fragmentShader,
      defines: { TRACK_N: SAMPLES },
      uniforms: { ...uniforms, uTrack: { value: track } },
    }));
    this.mesh.frustumCulled = false;
  }

  // Точка лыжни на доле пути a ∈ [0, 1], поднятая на высоту глаз
  eye(a, out) {
    this.curve.getPointAt(THREE.MathUtils.clamp(a, 0, 1), out);
    out.y = Terrain.eyeAt(out.x, out.z);
    return out;
  }

  // Высота глаз над кулуаром: шум там подавлен, хватает аналитической части формулы из terrain.vert.
  static eyeAt(x, z) {
    return -z * 0.38 + Math.abs(x) * 0.22 + 2.2;
  }
}
