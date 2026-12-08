// A repeatable macro photograph substitute for no WebGL / reduced motion.
import { writeFileSync } from 'node:fs';
const w=152, h=162;
let seed=48219;
const unit=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const colors=['#ad3911','#c54a13','#d45514','#df5b16','#ee6e1b','#f77927','#ff8937','#ff9948','#ffad60','#ffc27b'];
const strands=colors.map(()=>[]);
const num=n=>Math.round(n*10)/10;
for(let j=0;j<70;j++) for(let i=0;i<64;i++){
  const x=(i+unit())*w/64, y=(j+unit())*h/70;
  const dr=Math.sin(x/w*6.28)*1.5+Math.sin((x+y)/h*12.56)*0.7;
  const len=3.3+unit()*6.2, dx=(unit()-.42)*2+dr*.28, c=Math.min(9,Math.floor(unit()*10));
  for(const xw of (x+dx<0?[0,w]:x+Math.max(dx,1)>=w?[0,-w]:[0])){
    for(const yw of (y+len>=h?[0,-h]:[0])){
      strands[c].push(`M${num(x+xw)} ${num(y+yw)}q${num(dx*.11)} ${num(len*.53)} ${num(dx)} ${num(len)}`);
    }
  }
}
const paths=strands.map((d,i)=>`<path fill="none" stroke="${colors[i]}" stroke-width="${i>7?0.55:i>4?0.79:1.14}" stroke-linecap="round" d="${d.join('')}"/>`);
writeFileSync(new URL('../src/nap-still.svg',import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#b3430e"/>${paths.join('')}</svg>\n`);
