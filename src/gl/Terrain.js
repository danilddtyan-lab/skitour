import * as THREE from 'three';
import heightFunction from './shaders/terrain-height.glsl?raw';
import vertexShader from './shaders/terrain.vert?raw';
import fragmentShader from './shaders/terrain.frag?raw';

export class Terrain {
  constructor(uniforms, quality) {
    const segments = quality.terrainSegments;
    const geometry = new THREE.PlaneGeometry(148, 93, segments, segments);
    geometry.rotateX(-Math.PI / 2).translate(0, 0, -38.5);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: heightFunction + vertexShader, fragmentShader, uniforms, transparent: true,
    }));
    this.mesh.frustumCulled = false;
  }
}
