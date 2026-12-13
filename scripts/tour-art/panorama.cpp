// Offline texture baker. Orthographic ray profiles traverse an eroded surface.
// The browser composites its own lit 3D foreground above this distant mountain range.
// See docs/tasks/TOUR.md for the reproducible build. No third-party assets.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
using std::sqrt, std::max, std::min;
constexpr int H=1500,W=2400;
constexpr double A=double(W)/H;
struct V {
 double r,g,b;
 V operator*(double t) const {return {r*t,g*t,b*t};}
 V operator+(V v) const {return {r+v.r,g+v.g,b+v.b};}
};
static V out[H][W];
static double last[W],row[W];
double clamp(double x){ return std::clamp(x,0.,1.); }
double sq(double x){ return x*x; }
double curve(double x){ return x*x*(3.-2.*x); }
template <class T> T mix(T a,T b,double k){ return a*(1-clamp(k))+b*clamp(k); }
V col(uint32_t v){ return {double(v>>16),double((v>>8)&255),double(v&255)}; }
double hash(uint32_t i,uint32_t j) {
 uint32_t n = i*2654435761u + j*1597334677u;
 n ^= n>>16; n *=0x7feb352du; n ^= n>>15; n *=0x846ca68bu; n^=n>>16;
 return (n/2147483648.)-1.;
}
double noise(double x,double y) {
 int i=int(floor(x)), j=int(floor(y));
 double u=curve(x-i),v=curve(y-j);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
double ridge(double x,double z,double f,int count) {
 x*=f;z*=f;
 double h=0,a=1.;
 for(int i=0;i<count;i++){
  double n=1-std::abs(noise(x,z));
  h+=a*(n*n-.48);
  double xx=x*1.70+z*1.15+3.5;z=z*1.70-x*1.15-4.3;x=xx;a*=.47;
 }
 return h;
}
double field(double x,double z,int layer) {
 double k=layer*3.51;
 double wy=noise(x*10.-k,z*8.+k);
 double wx=noise(x*7.+k,z*8.-k);
 double u=x+.032*wx+.007*wy, v=z+.024*wy;
 if(layer==0) return .504+.04*sin(15*u)+.025*cos(17*v+3*u)-1.2*std::abs(z)+.071*ridge(u+1,v,6,6);
 if(layer==2) return .21+.065*cos(10*u)+.098*sin(7*u+4*v+1.8)-1.34*std::abs(z)+.048*ridge(u-2,v,4,7);
 // Peak, saddle and buttress elevations in an orthographic projection.
 double h=.14;
 auto peak=[&](double a,double b,double alt,double slope,double skew){
  double d=v-b;
  double radius=sqrt(sq(u-a-d*skew)+sq(.78*d));
  h=max(h,alt-slope*radius);
 };
 peak(.1,.05,.66,.77,.3);
 peak(.39,-.01,.59,1.12,.5);
 peak(.62,.115,.51,.9,-.6);
 peak(.87,-.1,.677,1.1,.04);
 peak(1.143,-.061,.815,1.12,-.35);
 peak(1.278,.062,.761,1.12,.22);
 peak(1.37,-.12,.628,1.,-.28);
 peak(1.53,.09,.67,1.08,.3);
 peak(1.12,.22,.574,1.3,-.42);
 peak(.87,.29,.39,.75,-.12);
 double amp=.014+.043*clamp((h-.33)*2.5);
 double gulley=ridge(u+v*.24+.18,v*.78,6,8);
 return h+amp*gulley+.008*ridge(u-.12*v,v*.51,20,6);
}
double rnd(){ return (double(rand())/RAND_MAX); }
int main(int argc,char**argv) {
 int mode=argc>1?atoi(argv[1]):0;
 bool night=mode==0, dawn=mode==1;
 V skyTop=col(night?0x08132b:dawn?0x263763:0x2d69a5);
 V skyMid=col(night?0x263c69:dawn?0x8486ac:0x87b5dc);
 V skyBase=col(night?0xeb9c86:dawn?0xffcfb1:0xd5e6ee);
 double sx=night?1.347:.836, sy=night?.146:dawn?.285:.141;
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
  double x=double(i)/H,y=double(j)/H;
  double d=sqrt(sq(x-sx)+sq(y-sy));
  V sky=mix(skyTop,skyMid,y*2.85);
  sky=mix(sky,skyBase,sq(clamp((y-.12)*3.09)));
  double streak=std::abs(noise(x*8.,y*145.)+.24*noise(x*21.+4,y*231.));
  double c=clamp(noise(x*3.,y*40.)+streak*.5-.35);
  sky=mix(sky,skyBase,c*clamp(y*5-.28)*.24);
  if(night){
   sky=sky+V{28,35,49}*exp(-d*17);
   if(d<.017&&sq(x-sx-.006)+sq(y-sy+.007)>.000251) sky=col(0xfffaf0);
  }else{
   sky=sky+V{130,90,52}*exp(-d*7.2);
   if(d<.023) sky=col(0xfff9dc);
  }
  out[j][i]=sky;
 }
 if(night||dawn) for(int i=0;i<740;i++){
  int x=2+rnd()*(W-5),y=2+rnd()*(H*.5);
  double f=pow(rnd(),3)*clamp(1-y/(H*.5))*(night?1.:.32);
  for(int a=-2;a<=2;a++)for(int b=-2;b<=2;b++)
    out[y+a][x+b]=out[y+a][x+b]+col(0xdbf3ff)*(exp(-(a*a+b*b)*.84)*f);
 }
 V rock=col(night?0x0b1734:dawn?0x273454:0x405777);
 V snow=col(night?0xbbc9e6:dawn?0xf6f4ed:0xfbffff);
 V cast=col(night?0x334e81:dawn?0x697da5:0x96b8d9);
 for(int l=0;l<3;l++){
  double dz=1./H;

  for(int j=int(-.29*H);j<int((l==1?.78:.46)*H);j++){
   double z=j*dz;
   for(int i=0;i<W;i++) row[i]=field(i*dz,z,l);
   double prev=-1.;
   for(int i=0;i<W;i++){
    double x=i*dz, h=row[i],dx=.5*(row[min(i+1,W-1)]-row[max(0,i-1)])/dz,dz0=(h-last[i])/dz;
    double y=1.-h+z*.365,y0=1.-last[i]+(z-dz)*.365;
    last[i]=h;
    prev=max(prev-dz*(night?.24:dawn?.38:.84),h);
    double shadow=clamp(1.-(prev-h)*95.);
    if(j==int(-.29*H)||y<=y0||y0>=1.)continue;
    double slope=sqrt(1.+sq(dx)+sq(dz0));
    double light=clamp((dx*.78-(night?.12:.32)*dz0+(night?.24:dawn?.28:.77))/slope);
    double cover=clamp((1./slope-.31+.20*clamp((h-.56)*6)+.095*noise(x*226+z*36,z*72)+.09*noise(x*68,z*50))*3.9);
    V s=mix(cast,snow,.14*light+.82*light*shadow);
    V stone=rock*(.82+.39*light+.36*light*shadow);
    V C=mix(stone,s*(.87+.13*light),cover);
    double horizon=clamp((y-.18)*2.);
    if(night||dawn) C=mix(C,col(night?0xffb498:0xffaf88),clamp((.52-y)*4.7)*cover*light*shadow*(night?.45:.86));
    if(l==0) C=mix(C,skyBase,.59);
    if(l==1) C=mix(C,mix(skyMid,skyBase,.2),.045+.52*horizon);
    if(l==2) C=mix(C,rock,.25+.48*horizon);
    if(!night) C=C+V{90,52,22}*exp(-sqrt(sq(x-sx)+sq(y-sy))*10);
    for(int k=max(0,int(y0*H));k<min(int(y*H),H);k++) out[k][i]=C;
   }
  }
 }
 printf("P6\n%d %d\n255\n",W,H);
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
  double grain=(rnd()-.5)*5.2;
  V a=out[j][i];
  for(double v:{a.r,a.g,a.b})putchar(int(std::clamp(v+grain,0.,255.)));
 }
}
