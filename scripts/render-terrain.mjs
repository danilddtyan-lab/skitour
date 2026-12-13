import { writeFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { height } from './terrain-model.mjs';
const w=1440,h=900;
const camera=new PerspectiveCamera(50,w/h,.1,100);
camera.position.set(0,2.2,10);
camera.lookAt(0,.75,-15);
camera.updateMatrixWorld();
const sun=new Vector3(.82,.31,.56).normalize();
const point=(x,z)=>new Vector3(x,height(x,z),z);
const pixels=p=>{
  const q=p.clone().project(camera);
  return [Math.round((q.x+1)*w*.5),Math.round((1-q.y)*h*.5)];
};
const faces=[];
for(let z=-83;z<7;z+=1.8) for(let x=-72;x<72;x+=2.2){
  const a=point(x,z), b=point(x+2.2,z), c=point(x,z+1.8), d=point(x+2.2,z+1.8);
  for(const [p,q,r] of [[a,c,b],[b,c,d]]){
    const n=q.clone().sub(p).cross(r.clone().sub(p)).normalize();
    if(n.dot(camera.position.clone().sub(p))<=0) continue;
    const path=[p,q,r].map(pixels);
    if(path.every(([x])=>x<0)||path.every(([x])=>x>w)||path.every(([,y])=>y<0)||path.every(([,y])=>y>h)) continue;
    const L=Math.max(0,n.dot(sun)), snow=Math.max(0,Math.min(1,(n.y-.38)/.5));
    const f=.66*Math.min(1,1-Math.exp((z+4)*.024));
    const color=[33+snow*29,44+snow*35,74+snow*49].map((v,i)=>Math.round(v*(.68+.41*L)*(1-f)+[28,32,59][i]*f));
    faces.push({z:p.z+q.z+r.z,d:'M'+path.map(v=>v.join(' ')).join('L')+'Z',c:'#'+color.map(v=>v.toString(16).padStart(2,'0')).join('')});
  }
}
faces.sort((a,b)=>a.z-b.z);
writeFileSync(new URL('../public/terrain-dawn.svg',import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="d" cx=".79" cy=".70" r=".78"><stop stop-color="#645478"/><stop offset=".39" stop-color="#283066"/><stop offset="1" stop-color="#0a0f24"/></radialGradient></defs><path fill="url(#d)" d="M0 0h${w}v${h}H0Z"/><g stroke-width="1.2" stroke-linejoin="round">${faces.map(s=>`<path fill="${s.c}" stroke="${s.c}" d="${s.d}"/>`).join('')}</g></svg>\n`);
