import './styles/main.css';
import { detectQuality } from './core/quality.js';
import { Loader } from './core/Loader.js';
import { initScroll } from './core/scroll.js';
import { initEquipment } from './core/equipment.js';
import { initTracks, initForest } from './core/tracks.js';
import { initSound } from './core/sound.js';
import { Stage } from './gl/Stage.js';
import { startBenchmark } from './core/benchmark.js';

const quality = detectQuality();
const sound = initSound();
initEquipment(sound);
initTracks(sound);
initForest();
const journey=initScroll(sound,quality);
const canvas=document.getElementById('gl');
const overlay=document.getElementById('loader');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let stage;

function fallback(){
  journey.setStage(null);
  canvas.hidden=true;
  overlay.remove();
  stage?.dispose();
  stage=null;
}

motion.addEventListener?.('change',()=>{
  quality.reduced=motion.matches;
  if(quality.reduced)fallback();
  window.dispatchEvent(new Event('resize'));
});

async function boot(){
  document.documentElement.classList.toggle('is-low',quality.low);
  const context=quality.reduced ? null : canvas.getContext('webgl2',{
    alpha:true, antialias:!quality.low,
    powerPreference:quality.low?'low-power':'high-performance',
  });
  if(!context){fallback();return;}
  const renderer=new Stage(canvas,quality,context);
  stage=renderer;
  await new Loader(overlay).run([
    ['Свет и снег',()=>renderer.compile()],
    ['Первый кадр',()=>renderer.warmup()],
  ]);
  if(stage!==renderer)return;
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  journey.setStage(stage);
  stage.start();
  canvas.hidden=false;
}
boot().catch(fallback).then(()=>startBenchmark(stage));
