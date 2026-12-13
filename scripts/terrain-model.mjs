const mix = (a,b,t) => a+(b-a)*t;
const fract = x => x-Math.floor(x);
const mod = (x,n) => x-n*Math.floor(x/n);
const lattice = (x,z) => mod(x*x*17+z*z*31+x*z*13+x*37+z*67,251)/250;
const curve = x => x*x*(3-2*x);
export function ridged(x,z) {
  let a=.56, sum=0;
  for(let j=0;j<4;j++){
    const i=Math.floor(x), k=Math.floor(z), u=curve(fract(x)), v=curve(fract(z));
    const value=mix(mix(lattice(i,k),lattice(i+1,k),u),mix(lattice(i,k+1),lattice(i+1,k+1),u),v);
    sum+=a*(1-Math.abs(2*value-1))**2;
    [x,z]=[1.7*x-1.26*z+8.1,1.26*x+1.7*z+13.4];
    a*=.49;
  }
  return sum;
}
export function height(x,z) {
  const along=Math.max(0,Math.min(1,(-z+2)/58));
  const r1=Math.exp(-(((x-10-4*Math.sin(z*.08))*.086)**2));
  const r2=Math.exp(-(((x+18)*.071)**2));
  const ridgeMask=Math.exp(-(((z+35)*.054)**2));
  return -4+along*3.4+ridgeMask*(r1*11.2+r2*6.1)+(ridged(x*.16+1.7,z*.16+4.8)-.41)*mix(1.6,8,ridgeMask);
}
