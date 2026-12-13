// Only non-musical field sounds. No audio context or sample allocation until opt-in.
export function initSound() {
  const button = document.querySelector('.sound');
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, sample, wind, gust, master, muted=true, ready=false, current=0, last=-1, breath=0;
  let target=.065, speed=460;
  function source() {
    const src=ctx.createBufferSource();
    src.buffer=sample;
    return src;
  }
  function create(){
    ctx = new Audio();
    sample=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const data=sample.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    master=ctx.createGain();
    master.gain.value=0;
    master.connect(ctx.destination);
    const noise=source();
    noise.loop=true;
    wind=ctx.createBiquadFilter();
    wind.type='lowpass';
    wind.Q.value=.2;
    gust=ctx.createGain();
    noise.connect(wind).connect(gust).connect(master);
    noise.start();
    ready=true;
  }
  function sync(){
    if(!ready)return;
    const now=ctx.currentTime;
    master.gain.setTargetAtTime(document.hidden || muted ? 0 : .85,now,.035);
    wind.frequency.setTargetAtTime(speed,now,.25);
    gust.gain.setTargetAtTime(target,now,.14);
  }
  function burst(frequency, duration, volume, attack=.018){
    if(!ready || muted || document.hidden || ctx.state!=='running')return;
    const t=ctx.currentTime;
    const noise=source();
    const band=ctx.createBiquadFilter();
    band.type='bandpass';
    band.frequency.value=frequency*(.88+Math.random()*.22);
    band.Q.value=.85;
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    noise.connect(band).connect(gain).connect(master);
    noise.start(t,Math.random()*2);
    noise.stop(t+duration);
    noise.onended=()=>{noise.disconnect();band.disconnect();gain.disconnect();};
  }
  function touch(){
    if(!ready || ctx.currentTime-last<.095)return false;
    last=ctx.currentTime;
    return true;
  }
  if (Audio) {
    button.hidden=false;
    button.addEventListener('click',async()=>{
      if(button.disabled)return;
      try {
        if(!ready)create();
        if(muted && ctx.state!=='running'){
          button.disabled=true;
          await ctx.resume();
        }
        muted=!muted;
        sync();
        button.disabled=false;
        button.setAttribute('aria-pressed',String(!muted));
        button.title=muted?'Включить звуки гор':'Выключить звуки гор';
      } catch {
        muted=true;
        button.disabled=true;
        button.setAttribute('aria-label','Звук недоступен в этом браузере');
        button.querySelector('span').textContent='Нет звука';
      }
    });
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pagehide',()=>{
      if(ready)ctx.suspend().catch(()=>{});
    });
    window.addEventListener('pageshow',()=>{
      if(ready&&!muted)ctx.resume().then(sync).catch(()=>{muted=true;button.setAttribute('aria-pressed','false');});
    });
  }
  return {
    skin(done){
      if(done){burst(2500,.17,.17,.002);burst(580,.09,.2,.002);}
      else if(touch())burst(1700,.27,.08);
    },
    swoosh(){
      if(touch())burst(1200,.55,.102,.07);
    },
    change(p,previous,a){
      const hush=Math.min(1,Math.max(0,(Math.abs(p-5)-.1)*1.65));
      target=(.065+.06*a.travel+.09*a.powder)*hush;
      speed=410+800*a.travel+920*a.powder;
      if(!ready || muted)return;
      sync();
      if(p>1 && p<4.6 && previous>=0 && Math.abs(p-previous)<.18) {
        if(Math.floor(p*7)!==Math.floor(previous*7) && touch()){
          burst(650,.3,.13);
          burst(3200,.26,.048,.034);
        }
        if(ctx.currentTime-breath>2.4 && p!==current){
          breath=ctx.currentTime;
          burst(1050,1.12,.034,.35);
        }
      }
      current=p;
    },
  };
}
