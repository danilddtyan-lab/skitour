import * as THREE from 'three';
import palette from './shaders/palette.glsl?raw';
import vertexShader from './shaders/sky.vert?raw';
import fragmentShader from './shaders/sky.frag?raw';

// Полноэкранное небо с тремя процедурными хребтами. По мере набора высоты хребты
// уходят вниз, а свет меняется от сумерек к альпенглоу и ясному утру.
export class Sky {
  constructor(uniforms) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader, fragmentShader: palette + fragmentShader, uniforms, depthWrite: false, depthTest: false })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }
}
