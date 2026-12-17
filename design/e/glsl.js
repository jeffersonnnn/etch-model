// Three stacked 2D shaders: PAPER (fibre, grain, tray, liquid, light lines), STRIP (the photographed feather and its etched line), GLASS (fluted panes).
// Every layer bends with the same water, so the line, the shadow and the feather always agree.
const WATER = `
uniform float uT; uniform vec4 uRip[6]; uniform float uScroll;
const float TILE=430.;
const vec2 K[8]=vec2[8](vec2(1,1),vec2(-1,2),vec2(2,-1),vec2(3,1),vec2(-2,3),vec2(1,-4),vec2(4,3),vec2(-5,2));
const vec3 A[8]=vec3[8](vec3(1.,.31,.0),vec3(.62,.43,1.3),vec3(.55,.5,2.1),vec3(.30,.62,4.),vec3(.24,.7,.7),vec3(.19,.8,5.1),vec3(.12,.95,3.3),vec3(.10,1.1,1.9));
vec2 grad(vec2 x){ vec2 g=vec2(0); for(int i=0;i<8;i++){ float ph=6.2831853*dot(K[i],x)+A[i].z-A[i].y*uT; g+=K[i]*A[i].x*cos(ph); } return g; }
// ripples: xy = centre in page pixels, z = age in seconds, w = strength
vec3 rings(vec2 P){ vec3 o=vec3(0); for(int i=0;i<6;i++){ vec4 r=uRip[i]; if(r.w<=0.) continue; vec2 d=P-(r.xy-vec2(0,uScroll)); float l=length(d)+.001,f=l-r.z*150.,e=exp(-f*f/900.)*r.w*exp(-r.z*1.5)*smoothstep(0.,26.,l); o.xy+=d/l*sin(f*.21)*e; o.z+=cos(f*.21)*e; } return o; }
vec2 bend(vec2 P){ return grad(P/TILE)*1.15+rings(P).xy*5.; }
`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
export const QUAD = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a*2.-1.,0,1); }`;

// real caustics: a grid of light rays goes through the moving surface and lands on the paper. Where rays crowd, the paper is bright.
export const CAUST_V = HEAD + WATER + `in vec2 a; uniform float uDepth; out vec2 o,n;
void main(){ vec2 x=a*1.3-.15; o=x; n=x+grad(x)*uDepth; gl_Position=vec4(n*2.-1.,0,1); }`;
export const CAUST_F = HEAD + `in vec2 o,n; uniform vec3 uMask; out vec4 c;
void main(){ float a0=abs(determinant(mat2(dFdx(o),dFdy(o)))),a1=abs(determinant(mat2(dFdx(n),dFdy(n)))); c=vec4(uMask*min(a0/max(a1,1e-9),4.)*.16,1); }`;

export const PAPER = HEAD + WATER + `
uniform vec2 uRes; uniform float uDpr; uniform sampler2D tFib,tCau; uniform int uN; uniform vec4 uTray[6]; uniform vec4 uTs[6]; uniform vec4 uDark; uniform vec3 cDry,cWet,cNight,cLight,cGlow; out vec4 o;
float box(vec2 p,vec4 r,float q){ vec2 c=r.xy+r.zw*.5,d=abs(p-c)-r.zw*.5+q; return length(max(d,0.))+min(max(d.x,d.y),0.)-q; }
void main(){ vec2 P=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr, G=P+vec2(0,uScroll);
  int k=-1; float dist=1e4; for(int i=0;i<uN;i++){ float d=box(P,uTray[i],uTs[i].w); if(d<dist){dist=d;k=i;} }
  vec4 ts=k<0?vec4(0):uTs[k]; float liq=1.-smoothstep(-.6,.6,dist+9.); // inside the glass rim
  vec2 b=liq>0.?bend(P):vec2(0); vec3 rg=liq>0.?rings(P):vec3(0);
  float edge=k<0?0.:exp(-max(-dist-9.,0.)/13.); vec2 Q=P+b*liq;
  // heavy paper: fibre, tooth and light from the upper left
  vec2 fu=(Q+vec2(0,uScroll))/768.; vec4 f=texture(tFib,fu); float e=1./1024.; float hx=texture(tFib,fu+vec2(e,0)).r-texture(tFib,fu-vec2(e,0)).r, hy=texture(tFib,fu+vec2(0,e)).r-texture(tFib,fu-vec2(0,e)).r;
  float relief=(hx+hy*1.2)*.62, tone=(f.g-.5)*.06;
  // the dark sheet has a torn edge and lies on the light one
  float tear=(texture(tFib,vec2(G.x/900.,.37)).g-.5)*26.+(texture(tFib,vec2(G.x/210.,.71)).g-.5)*9.; float s0=G.y-uDark.x+tear,s1=uDark.y-G.y+tear; float sd=min(s0,s1); float night=smoothstep(-.7,.7,sd);
  vec3 dry=mix(cDry,cNight,night); dry*=1.-.30*(1.-night)*exp(-max(-sd,0.)/11.); dry=mix(dry,mix(cNight,cDry,.62),smoothstep(7.,0.,sd+f.r*7.-3.)*night);
  vec3 c=dry*(1.+relief*mix(1.,.8,night)+tone);
  if(k>=0){ // the tray: shadow on the paper, glass rim, liquid
    float sh=box(P-vec2(5,16),uTray[k],ts.w+6.); c*=1.-.34*exp(-max(sh,0.)/17.)*smoothstep(0.,2.,dist); float spill=exp(-pow((dist-7.)/5.,2.)); c+=cLight*spill*.16*(.4+.6*texture(tCau,P/TILE*.7).g*2.);
    if(liq>0.){ vec2 cu=P/TILE+b*.004; vec3 ca=texture(tCau,cu).rgb/.16; ca=ca*.66+.34*texture(tCau,cu.yx*.61+.31).rgb/.16; ca=max(ca-.62,0.); ca=min(pow(ca,vec3(1.3)),vec3(3.2));
      vec3 wet=cWet*(1.+relief*1.15+tone); wet*=mix(.80,1.,smoothstep(0.,70.,-dist)); float lg=ts.y;
      vec3 lit=wet*(.90+.10*ca); lit=mix(lit,cLight*vec3(1.,.985,.93),clamp(ca*.30*lg,0.,.92)); lit+=cLight*rg.z*.38; 
      vec3 table=mix(cGlow,vec3(1,.985,.93),smoothstep(40.,260.,-dist)*.6)*(1.+relief*.5)*(.93+.07*ca)+cLight*rg.z*.25; lit=mix(lit,table,ts.z);
      c=mix(c,lit,liq*ts.x); }
    // rim: a polished glass wall seen from above
    float r=1.-smoothstep(-.5,.5,abs(dist+4.5)-4.5); vec2 c0=uTray[k].xy+uTray[k].zw*.5; vec2 nn=normalize((P-c0)/uTray[k].zw+1e-4); float lamp=.5+.5*dot(nn,normalize(vec2(-.6,-1.)));
    vec3 gl=c*.80+cLight*(.10+.55*pow(lamp,5.)); float l1=exp(-pow((dist+1.2)/1.,2.)),l2=exp(-pow((dist+8.2)/.9,2.)); gl+=vec3(1,.99,.95)*(l1*(.10+.55*lamp*lamp)+l2*(.06+.45*(1.-lamp)*(1.-lamp))); gl*=1.-.28*exp(-pow((dist+5.6)/1.4,2.));
    c=mix(c,gl,r); c+=vec3(1,.98,.9)*edge*liq*(1.-r)*.10; }
  o=vec4(c,1); }`;

export const STRIP_V = HEAD + `in vec2 a; uniform vec4 uQ; uniform vec2 uVp; out vec2 P; void main(){ P=uQ.xy+a*uQ.zw; vec2 c=P/uVp*2.-1.; gl_Position=vec4(c.x,-c.y,0,1); }`;
export const STRIP = HEAD + WATER + `
in vec2 P; out vec4 o; uniform sampler2D tF,tM,tCau; uniform int uMode; // 0 shadow, 1 photo, 2 etched line
uniform vec3 uC; uniform vec2 uRot,uU; uniform float uL,uFlip,uShift,uLift,uAlpha,uStir,uHome,uClose,uRev,uW,uWarm,uBad,uPx,uGlow; uniform vec4 uWave,uClip; uniform vec3 cInk,cLight,cBad;
const float AS=4.1881;
float shaft(float x){ return .3948+x*(.9294+x*(-4.3387+x*(11.0143+x*(-12.8793+x*5.1284)))); }
float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  if(P.x<uClip.x||P.y<uClip.y||P.x>uClip.x+uClip.z||P.y>uClip.y+uClip.w) discard;
  vec2 q=P+bend(P)*(uMode==2?1.:uMode==0?1.:.30*(1.-uLift)); if(uMode==0) q-=vec2(7.,15.)*(1.+uLift*2.4);
  vec2 d=q-uC.xy; d=vec2(d.x*uRot.x+d.y*uRot.y,-d.x*uRot.y+d.y*uRot.x)/uL; d.y*=uFlip; vec2 uv=vec2(uC.z+d.x,.5+d.y*AS);
  float side=uv.y-shaft(clamp(uv.x,0.,1.)), a=abs(side)*2.;
  if(uHome!=0.){ float barb=floor((uv.x+a*.06)*260.); float k=smoothstep(a*.78,a*.78+.16,uClose*1.12-hash(barb)*.10); uv.x-=uHome*k/uL; }
  // barbs stir: the ends move, the shaft stays
  float st=uStir*a*a; uv.x+=st*(.0042*sin(uv.x*23.-uT*1.9+side*4.)+.0016*sin(uv.x*71.+uT*3.1)); uv.y+=st*.006*sin(uv.x*15.-uT*1.4);
  vec4 w=vec4(0); for(int i=0;i<4;i++){ if(uWave[i]>-.5){ float z=(uv.x+a*.07-uWave[i])/.032; w.x+=exp(-z*z); w.y+=z*exp(-z*z); } } uv.x+=w.y*.0016*a;
  float eu=min(uv.x-uU.x,uU.y-uv.x)*uL; // exact cut, in pixels
  if(uMode==1){ float c=clamp(eu/uPx+.5,0.,1.); if(c<=0.) discard; vec2 tu=vec2(uv.x+uShift,uv.y); vec4 t=texture(tF,tu,-.65); if(uv.y<0.||uv.y>1.) t=vec4(0); vec3 lo=textureLod(tF,tu,3.2).rgb; float ridge=max(dot(t.rgb-lo,vec3(.33)),0.);
    vec3 f=max(t.rgb*1.07-.045*t.a,0.); vec3 ca=texture(tCau,P/TILE+.2).rgb/.16; f*=.95+.07*ca*(1.-uLift); f=mix(f,f*vec3(1.25,1.17,1.02)+.04*t.a,uWarm);
    f+=cLight*t.a*w.x*(.10+ridge*2.3+.14*a); f+=cLight*t.a*uGlow*(.05+ridge*1.6); f=mix(f,f*.55+cBad*t.a*.45,uBad);
    float cut=exp(-eu*eu/2.2)*(uU.x>0.||uU.y<1.?1.:0.); f+=cut*t.a*.22;
    o=vec4(f,t.a)*c*uAlpha; }
  else if(uMode==0){ float c=smoothstep(-5.,5.,eu); float lod=log2(max(4096./uL/1.,1.))+1.9+uLift*1.8; vec2 tu=vec2(uv.x+uShift,uv.y); float s=textureLod(tF,tu,lod).a; if(uv.y<0.||uv.y>1.) s=0.; s=s*c*uAlpha*(.50-.20*uLift); o=vec4(cInk*s*.35,s); }
  else { if(uv.y<-.05||uv.y>1.05) discard; vec3 m=texture(tM,vec2(uv.x+uShift,uv.y)).rgb; float px=44.*uL/2048.; float sil=(m.r-.5)*px; float S=max(sil,-eu); float l=1.-smoothstep(uW-.55,uW+.55,abs(S));
    float ins=1.-smoothstep(-1.,0.,S); float sp=(m.g-.5)*px; float ls=(1.-smoothstep(uW*.55-.5,uW*.55+.5,abs(sp)))*ins*step(uv.x,.84);
    float sx=side*uL/AS; float shl=(1.-smoothstep(uW*.6,uW*.6+1.,abs(abs(sx)-1.6-uv.x*uL*.0052)))*ins; 
    float hp=max(4.4,uL*.0042); float hc=(uv.x*uL+abs(sx)*(side>0.?.82:1.05))/hp; float hd=abs(fract(hc)-.5)*hp; float dark=clamp(1.-m.b*1.35,0.,1.)*smoothstep(0.,3.,sp); float ht=(1.-smoothstep(.15+.55*dark-.35,.15+.55*dark+.45,hd))*ins*step(.18,dark)*(.35+.45*dark);
    float n=hash(floor(uv.x*420.)+floor(uv.y*90.)*7.3); float span=(uv.x-uU.x)/(uU.y-uU.x); float fr=uRev*1.35-(span*.55+abs(uv.y-.5)*.75+n*.07); float on=smoothstep(0.,.05,fr); float hot=smoothstep(.20,0.,fr)*on;
    float ink=max(max(l,ls*.85),max(shl*.8,ht))*on; float lip=0.; { float S2=S+1.5; lip=(1.-smoothstep(0.,1.2,abs(S2-uW)))*on*.28; }
    vec3 col=mix(cInk,cBad,uBad); col=mix(col,cLight*1.05,hot*.85); ink=min(ink*(1.+hot*.4),1.)*uAlpha; col=mix(col,cLight,uGlow*.8*max(l,ls));
    o=vec4(col*ink+vec3(1)*lip*(1.-ink)*uAlpha*.6,ink+lip*(1.-ink)*uAlpha*.35); } }`;

// the signature: the canvas stores how far along the line each pixel is
export const SIGN = HEAD + WATER + `in vec2 P; out vec4 o; uniform sampler2D tS; uniform vec4 uR; uniform float uP; uniform vec3 cInk,cLight; void main(){ vec2 q=P+bend(P); vec2 u=(q-uR.xy)/uR.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) discard; vec4 s=texture(tS,u); float t=s.a>.02?s.r/s.a:1.; float on=smoothstep(0.,.006,uP-t); float hot=smoothstep(.06,0.,uP-t)*on; float a=smoothstep(.2,.75,s.a)*on; o=vec4(mix(cInk,cLight,hot)*a,a); }`;

export const SHADE = HEAD + `in vec2 P; out vec4 o; uniform vec4 uR; uniform float uA; void main(){ vec2 d=abs(P-uR.xy-uR.zw*.5-vec2(6,12))-uR.zw*.5+8.; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-8.; float a=uA*.30*(1.-smoothstep(-14.,16.,s)); o=vec4(vec3(.05,.10,.14)*a,a); }`;

export const COPY = HEAD + `uniform sampler2D tS; uniform vec2 uRes; out vec4 o; void main(){ o=vec4(texture(tS,gl_FragCoord.xy/uRes).rgb,1); }`;
// fluted glass: each flute is a small cylinder lens. It squeezes what lies under it, with a little colour at the edges of each lens.
export const GLASS = HEAD + `in vec2 P; out vec4 o; uniform sampler2D tS; uniform vec4 uR; uniform vec2 uVp; uniform float uFl,uA,uPow,uT2; uniform vec3 cLight;
vec3 sc(vec2 p){ vec2 u=p/uVp; return texture(tS,vec2(u.x,1.-u.y)).rgb; }
void main(){ vec2 c=uR.xy+uR.zw*.5,h=uR.zw*.5; vec2 d=abs(P-c)-h+7.; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-7.; float m=1.-smoothstep(-.6,.6,s); if(m<=0.) discard;
  float x=(P.x-uR.x)/uFl; float f=fract(x)-.5, i=floor(x); float n=f*2.; float lens=n*(.55+.45*n*n); // steeper at the edge of each flute
  float base=-lens*uFl*uPow; float bev=smoothstep(-13.,0.,s); vec2 dir=normalize((P-c)/h+1e-4); vec2 bo=-dir*bev*bev*15.;
  vec3 k; vec2 q=P+bo; float ab=1.+.07; k.r=sc(q+vec2(base*ab,0)).r; k.g=sc(q+vec2(base,0)).g; k.b=sc(q+vec2(base*(2.-ab),0)).b; k=k*.62+.38*(sc(q+vec2(base,2.2))+sc(q+vec2(base,-2.2)))*.5;
  float sp=exp(-pow((n+.58)/.13,2.)), sp2=exp(-pow((n-.74)/.07,2.)); float vert=.55+.45*sin(P.y*.006+i*.35+P.x*.004+uT2*.25); k=k*(.965-.16*pow(abs(n),5.)); k+=cLight*sp*.20*vert+vec3(1)*sp2*.10;
  k=mix(k,k*.93+vec3(.06,.075,.08),.8); float rim=exp(-pow((s+1.3)/1.,2.)); float lamp=.5+.5*dot(dir,normalize(vec2(-.5,-1.))); k+=vec3(1)*rim*(.22+.6*lamp*lamp)+vec3(1)*bev*.07; k*=1.-.22*exp(-pow((s+4.5)/1.6,2.));
  o=vec4(k,1)*m*uA; }`;
