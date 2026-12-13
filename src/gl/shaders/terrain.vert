varying vec3 vGround;
varying float vDistance;
void main() {
  vec3 p=position;
  p.y=mountainHeight(p.xz);
  vGround=p;
  vec4 viewP=modelViewMatrix*vec4(p,1.0);
  vDistance=-viewP.z;
  gl_Position=projectionMatrix*viewP;
}
