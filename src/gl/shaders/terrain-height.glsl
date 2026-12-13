// Deterministic integer-lattice noise, mirrored by scripts/terrain-model.mjs.
float lattice(vec2 p) {
  return mod(p.x*p.x*17.0+p.y*p.y*31.0+p.x*p.y*13.0+p.x*37.0+p.y*67.0, 251.0)/250.0;
}
float valueNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(lattice(i),lattice(i+vec2(1.0,0.0)),u.x),
             mix(lattice(i+vec2(0.0,1.0)),lattice(i+vec2(1.0)),u.x),u.y);
}
float ridged(vec2 p) {
  float a=0.56, sum=0.0;
  for (int i=0;i<4;i++) {
    float r=1.0-abs(2.0*valueNoise(p)-1.0);
    sum+=a*r*r;
    p=vec2(p.x*1.7-p.y*1.26,p.x*1.26+p.y*1.7)+vec2(8.1,13.4);
    a*=0.49;
  }
  return sum;
}
float sqr(float x) { return x*x; }
float mountainHeight(vec2 p) {
  float along=clamp((-p.y+2.0)/58.0,0.0,1.0);
  float r1=exp(-sqr((p.x-10.0-4.0*sin(p.y*0.08))*0.086));
  float r2=exp(-sqr((p.x+18.0)*0.071));
  float ridgeMask=exp(-sqr((p.y+35.0)*0.054));
  return -4.0 + along*3.4 + ridgeMask*(r1*11.2+r2*6.1)
       + (ridged(p*0.16+vec2(1.7,4.8))-0.41)*mix(1.6,8.0,ridgeMask);
}
