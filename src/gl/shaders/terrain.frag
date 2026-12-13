uniform float uAltitude;
varying vec3 vGround;
varying float vDistance;

void main() {
  vec3 n=normalize(cross(dFdx(vGround),dFdy(vGround)));
  float sunlight=smoothstep(0.04,0.84,uAltitude);
  vec3 toSun=normalize(vec3(0.82,0.31,0.56));
  float lit=max(dot(n,toSun),0.0);
  // Wide scattering lobe softens terminators on the translucent snow surface.
  float scatter=pow(max(0.0,(dot(n,toSun)+0.42)/1.42),2.0)*(1.0-lit);
  float drift=0.96+0.04*sin(vGround.x*3.5+vGround.z*1.5);
  vec3 shale=mix(vec3(0.066,0.088,0.17),vec3(0.25,0.34,0.48),sunlight);
  vec3 snow=mix(vec3(0.18,0.23,0.39),vec3(0.75,0.82,0.92),sunlight);
  vec3 glow=mix(vec3(0.42,0.29,0.35),vec3(0.95,0.70,0.65),sunlight);
  float mantle=smoothstep(0.42,0.84,n.y+0.07*sin(vGround.z*0.7));
  vec3 col=mix(shale,snow,mantle)*(0.65+0.46*lit)*drift + glow*scatter*0.26;
  float thickness=0.012+0.017*exp(-max(0.0,vGround.y+3.8)*0.17);
  float haze=1.0-exp(-max(0.0,vDistance-7.0)*thickness);
  vec3 mist=mix(vec3(0.105,0.12,0.23),vec3(0.50,0.63,0.82),sunlight);
  // Two pressed ski grooves in the near ground. Screen-space width removes
  // aliasing as the trail recedes, while the distant slope fades into the panorama.
  float trail=vGround.x+1.7*sin(.22*vGround.z+.2);
  float dist=abs(abs(trail)-.14);
  float w=max(.014,fwidth(trail));
  float groove=(1.0-smoothstep(.025,.025+w,dist))*(1.0-smoothstep(.07,.2,w));
  col*=1.0-.39*groove*mantle;
  float blend=1.0-smoothstep(14.0,39.0,vDistance);
  gl_FragColor=vec4(mix(col,mist,haze*0.72),blend*.93);
}
