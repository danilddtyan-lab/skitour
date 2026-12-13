// Opt-in diagnostics: no DOM or per-frame measurement during normal visits.
export function startBenchmark(stage) {
  if (!new URLSearchParams(location.search).has('fps')) return;
  const output=document.createElement('output');
  output.className='fps-reading';
  output.textContent=stage ? 'Замер: дай сцене отрисоваться…' : 'WebGL2 недоступен или выключен: 3D не измеряется.';
  document.body.append(output);
  if (!stage) return;
  let start=0, last=0;
  const samples=[];
  stage.onFrame=()=>{
    const now=performance.now();
    if(!start || now-last>350){ start=now; samples.length=0; last=now; return; }
    if(now-start>=2200) samples.push(now-last);
    last=now;
    if(now-start<10200 || samples.length<10) return;
    const mean=samples.reduce((total, ms)=>total+ms,0)/samples.length;
    samples.sort((a,b)=>a-b);
    const p95=samples[Math.ceil(samples.length*.95)-1];
    output.textContent=`${Math.round(1000/mean)} FPS · 95% кадров ≤ ${p95.toFixed(1)} мс · ${innerWidth}×${innerHeight} CSS px · ${stage.q.low ? 'лёгкий' : 'полный'} режим`;
    stage.onFrame=null;
  };
}
