// The tour is a drawing in local coordinates. No geographic data is exported.
export const elevation = [1240, 1240, 1687, 2326, 2960, 3412, 3412, 2240, 1240];
export const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi, v));
export const ease = p => clamp(p)**2 * (3 - 2 * clamp(p));

export function metresAt(progress) {
  const n = clamp(progress, 0, elevation.length - 1);
  const i = Math.min(elevation.length - 2, Math.floor(n));
  return Math.round(elevation[i] + (elevation[i+1] - elevation[i]) * (n - i));
}

const topY = 52;
const footY = 353;
const centre = 190;
const count = 68;

export function initialLine() {
  return Array.from({length: count+1}, (_, i) => {
    const t = i / count;
    return centre + Math.sin(Math.PI * t) * (61 + 66*Math.sin(5.4*Math.PI * t));
  });
}

export function drawLine(line, x, y, lastIndex) {
  const end = clamp(Math.round((y-topY) * count / (footY-topY)),1,count-1);
  const start = lastIndex ?? end;
  const at = line[start];
  // Interpolate fast swipes too so the stroke never has holes.
  for (let k = Math.min(start,end); k <= Math.max(start,end); k++) {
    const w = k === end ? 1 : (k-start)/(end-start);
    line[k] = at + (clamp(x, 18, 362) - at) * w;
  }
  return end;
}
export function toPath(line) {
  let path = 'M' + centre + ' ' + topY;
  const dy = (footY-topY)/count;
  for (let n=1; n<count; n++) {
    const mid = (line[n] + line[n+1]) / 2;
    path += 'Q' + line[n].toFixed(1) + ' ' + (topY+n*dy).toFixed(1)
      + ' ' + mid.toFixed(1) + ' ' + (topY+(n+.5)*dy).toFixed(1);
  }
  return path + 'L' + centre + ' ' + footY;
}

function contourBands(target, bands, slope) {
  const ns = 'http://www.w3.org/2000/svg';
  for(let i=0; i<bands; i++){
    const path = document.createElementNS(ns, 'path');
    let d = '';
    for (let n=0; n<=100; n++) {
      const w = n/100;
      const y = 55 + 284*i/(bands-1) + Math.sin(w*5-i*.21)*14 + Math.cos(w*12+i*.34)*12;
      d += (n?'L':'M') + (10+w*360).toFixed(1) + ' ' + (y - slope*w*17).toFixed(1);
    }
    path.setAttribute('d', d);
    target.append(path);
  }
}
export function initTracks(sound) {
  const surface = document.querySelector('.powder-art');
  const steerer = document.querySelector('.steering');
  const trace = document.querySelector('#your-line');
  const onMap = document.querySelector('#final-line');
  let line = initialLine();
  let finger = null, prev = null;
  function render() {
    const d = toPath(line);
    trace.setAttribute('d',d);
    onMap.setAttribute('d',d);
  }
  function move(e) {
    if(e.pointerId!==finger) return;
    const rect = surface.getBoundingClientRect();
    const x = (e.clientX - rect.x)/rect.width*380;
    const y = (e.clientY - rect.y)/rect.height*400;
    prev = drawLine(line,x,y,prev);
    sound.swoosh();
    render();
  }
  contourBands(surface.querySelector('.snow-banks'),12,0);
  contourBands(document.querySelector('.contours'),32,1);
  surface.addEventListener('pointerdown',e=>{
    if(finger!==null || e.button!==0) return;
    finger = e.pointerId;
    surface.setPointerCapture(finger);
    move(e);
  });
  surface.addEventListener('pointermove', move);
  surface.addEventListener('lostpointercapture', () => { finger=null; prev=null; });
  steerer.addEventListener('input', () => {
    const delta = Number(steerer.value);
    line = initialLine().map((x,i)=>x + Math.sin(Math.PI*i/count)*delta*.53);
    sound.swoosh();
    render();
  });
  document.querySelector('.reset').addEventListener('click', () => {
    steerer.value = '0';
    line = Array(count+1).fill(centre);
    render();
  });
  render();
}

// Three depth bands, each batched into one SVG path.
export function initForest() {
  const root = document.querySelector('.woods');
  let seed = 8376;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const pairs = (x,y) => Math.round(x) + ' ' + Math.round(y);
  for (let band=0;band<3;band++){
    const ground = x => 320 + band*94 - (x - 850)**2*.00035 + 17*Math.sin(x*.008+band*4) + 6*Math.cos(x*.027);
    let d = 'M0 560';
    for (let x=0; x<=1600; x+=8) d += 'L'+pairs(x,ground(x));
    d+='L1600 560Z';
    for (let x=0; x<1600; x+=4+rand()*4+band*6) {
      const base = ground(x) + 6;
      const height = (12+rand()*47)*(1+band*.75)*(1+Math.abs(x-840)*.0013);
      d += 'M'+pairs(x,base-height);
      for (let k=1;k<=7;k++){
        const half = (.32 + k*.09)*height*.18;
        const y = base-height+k*.143*height;
        d+='L'+pairs(x+half,y)+'L'+pairs(x+half*.31,y-height*.06);
      }
      d+='L'+pairs(x,base);
      for (let k=7;k>=1;k--){
        const half = (.27 + k*.11)*height*.16;
        const y = base-height+k*.143*height;
        d+='L'+pairs(x-half,y)+'L'+pairs(x-half*.29,y-height*.06);
      }
      d+='Z';
    }
    const node = document.createElementNS(root.namespaceURI,'path');
    node.setAttribute('d',d);
    node.setAttribute('fill',['#101f3c','#0b1730','#070f24'][band]);
    root.append(node);
  }
}
