// Artwork only, not sampled terrain. Uses the tour's orthographic ridge renderer.
#define main renderTour
#include "tour-art/panorama.cpp"
#undef main
constexpr int B=928,D=2320;
static V canvas[B][D];
int mode=0;
double range(double x,double z,int layer) {
 double k=layer*1.98+mode*8.;
 double wx=noise(x*8+k,z*7-k),wy=noise(x*11-k,z*8+k);
 double u=x+.035*wx+.005*wy, v=z+.032*wy;
 if(layer==0) return .39+.105*sin(9*u)+.032*cos(16*v+3*u)-1.24*std::abs(z)+.072*ridge(u+2+k,v,6,6);
 if(layer==2) return .15+.06*cos(10*u)+.165*sin(4*u+4*v-2.45+k)-1.22*std::abs(z)+.045*ridge(u-2+k,v,4,7);
 double h=.12;
 auto peak=[&](double a,double b,double alt,double slope,double skew){
  double d=v-b;
  h=max(h,alt-slope*sqrt(sq(u-a-d*skew)+sq(.86*d)));
 };
 if(mode==0) {
  peak(.15,.03,.28,.75,-.31);
  peak(.66,.04,.40,.87,.3);peak(.9,-.03,.43,.74,-.37);peak(1.12,.11,.51,.78,.14);
  peak(1.39,-.09,.58,.88,.05);peak(1.6,-.06,.694,.92,.34);
  peak(1.78,-.02,.741,1.07,-.35);peak(1.862,-.09,.841,1.05,-.34);
  peak(2.025,.06,.725,.88,.47);peak(2.19,.062,.565,.78,-.35);
  peak(2.37,.03,.605,.73,.22);peak(2.57,-.05,.685,.96,-.22);
  peak(1.57,.32,.492,.84,-.58);
 } else {
  for(int i=0;i<11;i++)peak(.26*i,hash(i,mode+3)*.09,.55+hash(i+5,mode)*.2,.85+hash(i,mode)*.24,hash(i+2,mode+2)*.55);
  peak(.8+mode*.25,-.09,.805,.97+.09*mode,.35);
 }
 double gulley=ridge(u+v*.28+.12+k,v*.8,6,8);
 return h+(.018+.039*clamp((h-.28)*2.75))*gulley+.011*ridge(u-.12*v,v*.51,19,6);
}
int main(int argc,char**argv){
 mode=argc>1?atoi(argv[1]):0;
 srand(42+mode);
 V mist=col(0xf2f7f7), ice=col(0xd7e6ef);
 V rock=col(0x102b44),cast=col(0x709abb),snow=col(0xfffefa),sky=col(0xa6c4d7);
 if(mode==1){sky=col(0xc0d3dc);cast=col(0x7496aa);mist=col(0xfaf6ec);}
 if(mode==2){sky=col(0xf0bea1);cast=col(0x637da1);snow=col(0xffe1c6);rock=col(0x182a43);mist=col(0xfff4df);}
 if(mode==3){sky=col(0x98b8c0);cast=col(0x57818c);rock=col(0x152d34);mist=col(0xe2ece2);}
 for(int j=0;j<B;j++)for(int i=0;i<D;i++){
  double x=double(i)/B,y=double(j)/B;
  double c=clamp(noise(x*2.,y*28.)+std::abs(noise(x*9.,y*133.))*.34-.25);
  V C=mix(sky,mist,.035+y*1.8+c*.15);
  if(!mode) {
   double r=sqrt(sq(x-2.061)+sq(y-.297));
   C=mix(C,col(0xff6837),clamp((.143-r)*1000));
  }
  canvas[j][i]=C;
 }
 for(int l=0;l<3;l++){
  double dz=1./B;
  for(int j=int(-.32*B);j<int((l==1?.78:.5)*B);j++){
   double z=j*dz;
   for(int i=0;i<D;i++)row[i]=range(i*dz,z,l);
   double prev=-1.;
   for(int i=0;i<D;i++){
    double x=i*dz,h=row[i],dx=.5*(row[min(i+1,D-1)]-row[max(i-1,0)])/dz,dz0=(h-last[i])/dz;
    double y=1.-h+z*.365,y0=1.-last[i]+(z-dz)*.365;
    last[i]=h;
    prev=max(prev-dz*.61,h);
    double shadow=clamp(1.-(prev-h)*145.);
    if(j==int(-.32*B)||y<=y0||y0>=1.)continue;
    double slope=sqrt(1.+sq(dx)+sq(dz0));
    double light=clamp((dx*.86-.28*dz0+.75)/slope);
    double cover=clamp((1./slope-.47+.19*clamp((h-.5)*5)+.092*noise(x*217+z*51,z*71)+.08*noise(x*68,z*50))*5.1);
    V s=mix(cast,snow,.19*light+.86*light*shadow);
    V C=mix(rock*(.81+.42*light+.23*light*shadow),s*(.83+.17*light),cover);
    double hz=clamp((y-.30)*1.9);
    if(l==0) C=mix(C,mist,.68);
    if(l==1) C=mix(C,mist,.016+.48*hz);
    if(l==2) C=mix(C,rock,.34+.33*hz);
    for(int t=max(0,int(y0*B));t<min(int(y*B),B);t++) canvas[t][i]=C;
   }
  }
 }
 printf("P6\n%d %d\n255\n",D,B);
 for(int j=0;j<B;j++)for(int i=0;i<D;i++){
  double grain=(rnd()-.5)*10;
  V a=canvas[j][i];
  if(!mode) {
   double x=double(i)/B,y=double(j)/B;
   double t=clamp((x-.34+.22*y)*.97);
   a=mix(mix(col(0xf4f8f9),col(0xe7eff2),y),a,curve(t));
  }
  for(double v:{a.r,a.g,a.b})putchar(int(std::clamp(v+grain,0.,255.)));
 }
}
