import * as THREE from 'three';
import { Sky } from './Sky.js';
import { Snow } from './Snow.js';
import { Terrain } from './Terrain.js';
import { lowerResolution } from '../core/quality.js';
import { atmosphere } from '../core/scroll.js';

export class Stage {
  constructor(canvas, q, context) {
    this.q = q;
    this.renderer = new THREE.WebGLRenderer({canvas, context, alpha:true, antialias: !q.low});
    this.renderer.setClearColor(0, 0);
    this.renderer.setPixelRatio(q.dpr);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
    this.uniforms = {
      uTime: {value: 0},
      uAltitude: {value: 0},
      uWind: {value: new THREE.Vector2(0,0)},
      uSpray: {value: 0},
      uPointer: {value: new THREE.Vector2()},
      uResolution: {value: new THREE.Vector2(1, 1)},
      uPixelRatio: {value: q.dpr},
    };
    this.current = atmosphere(0);
    this.target = this.current;
    this.pointerTarget = new THREE.Vector2();
    this.onFrame = null;
    this.sky = new Sky(this.uniforms);
    this.snow = new Snow(this.uniforms, q);
    this.terrain = new Terrain(this.uniforms, q);
    this.scene.add(this.sky.mesh,this.terrain.mesh,this.snow.points);
    this.clock = new THREE.Clock();
    this.sampleStart=0;
    this.frames=0;
    this.events = new AbortController();
    const signal=this.events.signal;
    this.paused = document.hidden;
    this.resize();
    this.#pose(0);
    addEventListener('resize', () => this.resize(), {signal});
    if(!q.low) addEventListener('pointermove', e=>{
      this.pointerTarget.set((e.clientX / innerWidth)*2-1,1-2*e.clientY/innerHeight);
    },{passive:true,signal});
    document.addEventListener('visibilitychange', () => {
      this.paused=document.hidden;
      this.sampleStart=0;
      this.frames=0;
    },{signal});
  }
  setChapter(scene) {
    this.target=scene;
  }
  resize() {
    const w = innerWidth, h = innerHeight || 1;
    this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;
    this.camera.updateProjectionMatrix();
    this.uniforms.uResolution.value.set(w,h);
  }
  compile() {return this.renderer.compileAsync(this.scene,this.camera);}
  warmup() {
    this.renderer.render(this.scene,this.camera);
    return new Promise(r=>requestAnimationFrame(r));
  }
  start() { this.renderer.setAnimationLoop(()=>this.#tick()); }
  dispose() {
    this.renderer.setAnimationLoop(null);
    this.events.abort();
    this.scene.traverse(item=>{
      item.geometry?.dispose();
      item.material?.dispose();
    });
    this.renderer.dispose();
  }
  #pose(dt) {
    const u=this.uniforms;
    const k=1-Math.exp(-7*dt);
    const {light,sweep,travel,powder}=this.current;
    u.uTime.value+=dt;
    u.uAltitude.value=light;
    u.uSpray.value=powder;
    u.uPointer.value.lerp(this.pointerTarget,k*.45);
    // Integrate displacement instead of multiplying elapsed time by the latest wind.
    // Otherwise changing chapters teleports the particles after a long pause.
    u.uWind.value.x+=dt*(.3+light*1.35+powder*2.7);
    u.uWind.value.y+=dt*powder*4;
    const px=u.uPointer.value.x, py=u.uPointer.value.y;
    const x=px*.32 + sweep*1.9 + powder*Math.sin(travel*7.8)*1.2;
    this.camera.position.set(x, 2.24+travel*1.4+py*.16, 10 - travel*5.5);
    this.camera.lookAt(-sweep*2.85+px*.45,2.95+travel*1.35,-15);
    this.camera.rotateZ(.024*sweep-.038*powder*Math.sin(travel*10));
  }
  #tick() {
    if(this.paused)return;
    const dt=Math.min(this.clock.getDelta(),1/20);
    if(this.current!==this.target){
      const k=1-Math.exp(-7*dt);
      for(const key of ['light','travel','sweep','powder']) {
        this.current[key]+=(this.target[key]-this.current[key])*k;
      }
    }
    this.#pose(dt);
    this.renderer.render(this.scene,this.camera);
    this.onFrame?.(this.uniforms.uAltitude.value);
    const now=performance.now();
    if(!this.sampleStart)this.sampleStart=now;
    this.frames++;
    if(now-this.sampleStart>2500){
      if(lowerResolution(this.q,1000*this.frames/(now-this.sampleStart))) {
        this.renderer.setPixelRatio(this.q.dpr);
        this.uniforms.uPixelRatio.value=this.q.dpr;
        this.snow.points.geometry.setDrawRange(0,this.q.flakes);
        this.resize();
      }
      this.frames=0;
      this.sampleStart=now;
    }
  }
}
