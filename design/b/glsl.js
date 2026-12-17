// All shaders. One world (sky, water, stone) that the page sees and the glass bends, one glass that marches through the baked bird.
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D;
#define sat(x) clamp(x,0.,1.)
uniform sampler2D tSky,tStone,tShade; uniform vec3 uSun,cTop,cHor,cCloud,cRidge,cWater,cStone,cLight; uniform float uFront,uBack,uTime,uNight; uniform vec4 uShR; uniform vec3 uCam; uniform mat4 uVP;
const float WY=-.62; float gB=0.;
vec3 sky(vec3 d){ float e=asin(clamp(d.y,-1.,1.)); vec4 s=textureLod(tSky,vec2(atan(d.z,d.x)/6.2831853+.5+uTime*.0006,e/3.14159265+.5),0.);
  vec3 c=mix(cHor,cTop,pow(sat(d.y*2.1),.72)); c=mix(c,cCloud*(.82+.3*s.g),s.r*smoothstep(-.02,.16,d.y)*.85);
  c=mix(c,mix(mix(cRidge,cHor,.50-.26*s.a),cHor,smoothstep(.062,-.004,d.y)*.86),s.b); float k=sat(dot(d,uSun)); return c+cLight*(pow(k,14.)*.16+pow(k,260.)*1.3); }
vec3 tone(vec3 c){ c=max(c,0.); c=1.-exp(-c*1.32); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.07); c=pow(sat(c),vec3(1./2.2)); return mix(c,c*c*(3.-2.*c),.42); }
vec3 water(vec3 p,vec3 d,float t){ float far=1./(1.+t*t*.0016),lo=max(log2(max(t,1.))*.95,gB); vec2 q=p.xz; vec2 n=(textureLod(tStone,q*vec2(.05,.11)+uTime*vec2(.0042,.003),lo).ba+textureLod(tStone,q.yx*vec2(.17,.09)-uTime*vec2(.005,.0036),lo).ba-1.)*.34*far;
  vec3 r=reflect(d,normalize(vec3(n.x,1.,n.y*1.6))); r.y=abs(r.y)+.005; float f=.12+.88*pow(1.-sat(-d.y),4.); vec3 c=mix(cWater,sky(r),sat(f*.9+.30)); return mix(c,cHor,sat(1.-exp(-t*.0075))*.75); }
vec3 stone(vec3 p,vec3 n,float t){ vec2 uv=abs(n.y)>.5?p.xz:vec2(p.x,p.y+p.z); float l=max(log2(max(t,.5)*.55),gB*.5); vec4 a=textureLod(tStone,uv*.21,l),b=textureLod(tStone,uv*.83+.37,l+1.6); vec3 al=cStone*(.70+.36*a.r+.34*(b.r-.5)-.20*a.g*(1.-.5*b.g)-.16*b.g);
  vec3 nn=normalize(n+vec3(a.b-.5,0.,a.a-.5)*.62*abs(n.y)+vec3(b.b-.5,0.,b.a-.5)*.5*abs(n.y)); float s=sat(dot(nn,uSun));
  vec3 sh=vec3(1.); vec2 g=(p.xz-uShR.xy)/uShR.zw; if(n.y>.3&&g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.){ vec2 e=smoothstep(vec2(0.),vec2(.08),g)*smoothstep(vec2(0.),vec2(.08),1.-g); sh=mix(sh,texture(tShade,g).rgb,e.x*e.y); }
  vec3 amb=mix(cHor,cTop,.45)*(n.y>.3?.62:1.34); float ao=1.; if(n.y>.3){ vec2 q=(p.xz-(uShR.xy+uShR.zw*.5)-uAO.xy)/vec2(.62,.46)/max(uAO.z,.01); ao=1.-.55*uAO.w*exp(-dot(q,q)*1.5); } return al*(amb*ao+cLight*s*sh*1.25*(1.-.75*uNight)); }
// nearest thing the ray meets: 0 sky, 1 stone, 2 water
vec3 world(vec3 o,vec3 d,out float t){ t=1e5; if(d.y<-1e-4){ float a=-o.y/d.y; if(a>0.){ vec3 p=o+d*a; if(p.z<uFront&&p.z>uBack){ t=a; float b=smoothstep(uFront-.035,uFront,p.z)+smoothstep(uBack+.03,uBack,p.z)*-.6; return stone(p,normalize(vec3(0.,1.,b*.9)),t)*(1.+.12*max(b,0.)); } } }
  if(o.z>uFront&&d.z<0.){ float a=(uFront-o.z)/d.z; vec3 p=o+d*a; if(p.y<0.){ t=a; return stone(p,vec3(0.,0.,1.),t)*(1.-.12*sat(-p.y*.5))*(1.+.28*smoothstep(-.022,-.004,p.y))*(1.-.10*smoothstep(-.075,-.03,p.y)*smoothstep(-.02,-.04,p.y)); } }
  if(d.y<-1e-4){ float a=(WY-o.y)/d.y; if(a>0.){ t=a; return water(o+d*a,d,a); } } return sky(d); }
// the same world for the glass, with a dark card at each side and a bright one above, as in a glass photograph
vec3 seen(vec3 o,vec3 d){ float t; gB=3.6; vec3 c=world(o,d,t); float b=smoothstep(.05,.55,d.z)*smoothstep(-.25,.1,d.y)*(1.-smoothstep(.35,.62,d.y)); c*=1.-.72*b*smoothstep(.25,.5,abs(d.x)); c+=cLight*.9*smoothstep(.06,.0,abs(d.y-.66)-.11)*smoothstep(.06,0.,abs(d.x+.38)-.2)*step(0.,d.z)*(1.-uNight*.6); gB=0.; return c; }
`.replace("uniform mat4 uVP;", "uniform mat4 uVP; uniform vec4 uAO;");

export const GLASS = /* glsl */`
uniform sampler3D tS,tV,tP; uniform vec3 bMin,bSz,cPulse,dyeA,dyeB,eye; uniform float eyeR; uniform vec4 uTurn,uPu[4]; uniform vec4 uPl[7]; uniform int uPc; uniform float uGrow,uSeam,uLit;
vec3 tw(vec3 p){ float w=smoothstep(.66,1.04,p.y)*smoothstep(-.3,.2,p.x),a=uTurn.x*w,b=uTurn.y*w; vec3 q=p-vec3(.4,.86,0.); float c=cos(a),s=sin(a); q=vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x); c=cos(b);s=sin(b); q=vec3(c*q.x+s*q.y,c*q.y-s*q.x,q.z); return q+vec3(.4,.86,0.); }
vec2 sb(vec3 p){ vec3 u=(p-bMin)/bSz,v=clamp(u,.006,.994); vec2 r=textureLod(tS,v,0.).rg; return vec2(r.x+length((u-v)*bSz),r.y); }
float cell(vec3 p){ if(uPc<0||uPc>7) return -9.; float d=-9.; for(int i=0;i<7;i++) d=max(d,dot(p,uPl[i].xyz)-uPl[i].w); return d; }
float map(vec3 p){ return max(sb(tw(p)).x-uGrow,cell(p)); }
// smooth cubic lookup, so the bent light shows no grid
float cub(vec3 p){ vec3 n=vec3(textureSize(tS,0)),u=(p-bMin)/bSz*n-.5,i=floor(u),f=u-i,f2=f*f,f3=f2*f; vec3 a=(1.-3.*f+3.*f2-f3)/6.,b=(4.-6.*f2+3.*f3)/6.,c=(1.+3.*f+3.*f2-3.*f3)/6.,d=f3/6.,g0=a+b,g1=c+d,h0=(i-.5+b/g0)/n,h1=(i+1.5+d/g1)/n;
  #define T3(x,y,z) textureLod(tS,vec3(x,y,z),0.).r
  return g0.z*(g0.y*(g0.x*T3(h0.x,h0.y,h0.z)+g1.x*T3(h1.x,h0.y,h0.z))+g1.y*(g0.x*T3(h0.x,h1.y,h0.z)+g1.x*T3(h1.x,h1.y,h0.z)))+g1.z*(g0.y*(g0.x*T3(h0.x,h0.y,h1.z)+g1.x*T3(h1.x,h0.y,h1.z))+g1.y*(g0.x*T3(h0.x,h1.y,h1.z)+g1.x*T3(h1.x,h1.y,h1.z))); }
vec3 nrm(vec3 p){ if(uPc>=0&&uPc<8){ float d=sb(tw(p)).x-uGrow,m=-9.; vec3 n=vec3(0.); for(int i=0;i<7;i++){ float q=dot(p,uPl[i].xyz)-uPl[i].w; if(q>m){m=q;n=uPl[i].xyz;} } float k=.014,h=sat(.5+.5*(m-d)/k); if(h>=1.) return n; vec2 e=vec2(.009,-.009); vec3 g=normalize(e.xyy*cub(tw(p+e.xyy))+e.yyx*cub(tw(p+e.yyx))+e.yxy*cub(tw(p+e.yxy))+e.xxx*cub(tw(p+e.xxx))); return normalize(mix(g,n,h)); }
  vec2 e=vec2(.009,-.009); return normalize(e.xyy*cub(tw(p+e.xyy))+e.yyx*cub(tw(p+e.yyx))+e.yxy*cub(tw(p+e.yxy))+e.xxx*cub(tw(p+e.xxx))); }
vec2 slab(vec3 o,vec3 d,vec3 lo,vec3 hi){ vec3 a=(lo-o)/d,b=(hi-o)/d,m=min(a,b),M=max(a,b); return vec2(max(max(m.x,m.y),m.z),min(min(M.x,M.y),M.z)); }
// walk inside the glass: gather dye, threads, bubbles. Returns the distance to the far side.
float inside(vec3 o,vec3 d,float tmax,inout vec3 tau,inout vec3 glow){ float t=.008+STMIN*fract(sin(dot(o.xy+d.yz,vec2(127.1,311.7)))*43758.5); for(int i=0;i<STEPS;i++){ vec3 p=o+d*t,q=tw(p); vec2 s=sb(q); float D=-max(s.x-uGrow,cell(p)); if(D<.0012||t>tmax) break;
    vec3 u=(q-bMin)/bSz; vec4 v=textureLod(tV,u,0.); vec3 off=(v.xyz-.50196)*.1205; float dt=max(length(off),v.w*.06-.011); float st=max(min(min(D,dt*.75),max(s.y,.004)),STMIN);
    float core=smoothstep(.0,.085,-s.x),pl=smoothstep(-.20,.34,-q.x*.78+(q.y-.62)*.5+.02); tau+=st*core*mix(dyeA,dyeB,pl);
    vec4 h=textureLod(tP,u,0.); float th=exp(-dt*dt*21000.),ha=exp(-dt*dt*1500.),e=0.; for(int k=0;k<4;k++){ float a=(h.r-uPu[k].x)*uPu[k].w; e+=uPu[k].y*exp(-a*a)*(.12+.88*step(fract(h.g*7.13+uPu[k].z),.34)); }
    vec3 T=exp(-tau); glow+=st*T*(th*(cLight*.5+cHor*.4)*(6.4-4.4*uNight)+cPulse*(th*(e*58.+uLit*12.)+ha*(e*3.4+uLit*.6))); tau+=st*th*vec3(11.);
    if(s.y<.0045){ vec2 k=vec2(.012,-.012); vec3 n=normalize(k.xyy*sb(q+k.xyy).y+k.yyx*sb(q+k.yyx).y+k.yxy*sb(q+k.yxy).y+k.xxx*sb(q+k.xxx).y); float f=1.-abs(dot(n,d)); glow+=T*(cHor*(.04*f+.42*pow(f,5.))+cLight*.9*pow(sat(dot(n,normalize(vec3(-.4,.8,.5)))),24.))*.8; tau+=vec3(.04+.4*f*f)*.5; t+=.05; }
    if(uSeam>0.){ float a=9.,b=9.; for(int k=0;k<8;k++){ float w=length(p-uSd[k]); if(w<a){b=a;a=w;} else b=min(b,w); } glow+=T*cPulse*st*uSeam*exp(-(b-a)*(b-a)*9000.)*9.; }
    t+=st; } return t; }
`.replace("uniform float uGrow", "uniform vec3 uSd[8]; uniform float uGrow");

const VP = /* glsl */`in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; `;
export const birdV = VP + /* glsl */`uniform vec3 bbLo,bbHi; out vec3 vP; void main(){ vP=mix(bbLo,bbHi,position+.5); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(vP,1.); }`;
export const birdF = COMMON + GLASS + /* glsl */`
in vec3 vP; out vec4 O; uniform mat4 modelMatrix; uniform vec3 bbLo,bbHi,oCam; uniform float uPx,uFog,uAlpha,uBad; uniform vec4 uClip; uniform mat4 uBlk;
vec3 W(vec3 d){ return normalize(mat3(modelMatrix)*d); } vec3 WP(vec3 p){ return (modelMatrix*vec4(p,1.)).xyz; }
float outC(vec3 p){ if(uClip.w<=0.) return -9.; vec3 q=abs((uBlk*vec4(WP(p),1.)).xyz)-uClip.xyz; return -max(q.x,max(q.y,q.z))/length(modelMatrix[0].xyz); }
void main(){ vec3 o=oCam,d=normalize(vP-oCam); vec2 b=slab(o,d,bbLo,bbHi); float t=max(b.x,0.),best=9.,bt=t; bool hit=false,isEye=false; vec3 p;
  for(int i=0;i<70;i++){ p=o+d*t; float m=max(map(p),outC(p)); if(uPc<0||uPc==0||uPc>7){ vec3 q=tw(p); q.z=abs(q.z); float e=length(q-eye)-eyeR; if(max(e,uPc==0?cell(p):-9.)<m&&uGrow<.01){ m=e; isEye=true; } else isEye=false; } float px=uPx*t; if(m<.0009){hit=true;bt=t;break;} if(m/px<best){best=m/px;bt=t;} t+=m*.86; if(t>b.y) break; }
  float a=hit?1.:1.-sat(best); if(a<.02) discard; p=o+d*bt; if(!hit) isEye=false;
  vec3 n=nrm(p); if(isEye){ vec3 q=tw(p),c=eye; c.z*=sign(q.z); n=normalize(q-c); float ca=cos(-uTurn.x),sa=sin(-uTurn.x); n=vec3(ca*n.x+sa*n.z,n.y,ca*n.z-sa*n.x); }
  if(dot(n,d)>0.) n=normalize(n-d*dot(n,d)*1.02); vec3 wp=WP(p),r=reflect(d,n); float F=.04+.96*pow(1.-sat(-dot(n,d)),5.); vec3 R=seen(wp+W(n)*.01,W(r)); float sp=pow(sat(dot(W(r),normalize(vec3(-.42,.78,.46)))),420.)*6.*(1.-.6*uNight); vec3 col;
  if(isEye){ col=vec3(.022,.008,.02)+R*(F+.05)+sp+cLight*.5*smoothstep(.93,.97,dot(W(n),normalize(vec3(-.3,.55,.78)))); }
  else { vec3 tau=vec3(0.),glow=vec3(0.),r1=refract(d,n,.664); float L=inside(p,r1,4.,tau,glow); vec3 q=p+r1*L,m=-nrm(q); if(dot(m,r1)>0.) m=-m; vec3 x=refract(r1,m,1.506),acc=vec3(0.); float w=1.;
    if(dot(x,x)<.1){ r1=reflect(r1,m); L=inside(q+m*.004,r1,4.,tau,glow); q=q+r1*L; m=-nrm(q); if(dot(m,r1)>0.) m=-m; x=refract(r1,m,1.506); if(dot(x,x)<.1) x=r1; }
    vec3 xr=refract(r1,m,1.47),xb=refract(r1,m,1.55); if(dot(xr,xr)<.1) xr=x; if(dot(xb,xb)<.1) xb=x; vec3 wq=WP(q); wq.y=max(wq.y,.004);
    vec3 T=vec3(seen(wq,W(xr)).r,seen(wq,W(x)).g,seen(wq,W(xb)).b)*exp(-tau); float fog=uFog*(1.-exp(-L*3.2)); T=mix(T,(cHor*.62+cLight*.2)*exp(-tau*.22),fog); glow*=1.-fog*.75;
    col=T*(1.-F)+glow+R*F+sp; col=mix(col,col*vec3(1.25,.45,.5)+vec3(.12,0.,.01),uBad); }
  O=vec4(tone(col),1.)*a*uAlpha; }`;

export const blockV = VP + /* glsl */`in vec3 normal; out vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`;
export const blockF = COMMON + GLASS + /* glsl */`
in vec3 vP,vN; out vec4 O; uniform mat4 modelMatrix,uToP; uniform vec3 oCam,bbLo,bbHi; uniform float uH,uEtch,uGlowE,uMir,uShow,uBad,uHov,uHas,uEH; uniform vec4 uTile; uniform sampler2D tEt; uniform vec2 uRes; uniform mat4 uIVP;
vec3 W(vec3 d){ return normalize(mat3(modelMatrix)*d); }
vec2 etch(vec2 q){ vec2 u=q/uEH*.5+.5; if(u.x<.01||u.x>.99||u.y<.01||u.y>.99) return vec2(9.,0.); vec2 e=texture(tEt,(uTile.xy+u)/3.).rg; return vec2((e.x-.50196)*31.875/224.*2.*uEH,e.y); }
void main(){ if(uMir>.5){ vec2 c=gl_FragCoord.xy/uRes*2.-1.; vec4 a=uIVP*vec4(c,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); float t; vec3 o=uCam; if(d.y>=0.) discard; float k=-o.y/d.y; vec3 p=o+d*k; if((p.z>uBack)||o.z+d.z*k>uBack) discard; }
  vec3 d=normalize(vP-oCam),n=normalize(vN); if(dot(n,d)>0.) n=-n; vec3 wp=(modelMatrix*vec4(vP,1.)).xyz; float F=.035+.965*pow(1.-sat(-dot(n,d)),5.); vec3 R=uMir>.5?cHor:seen(wp+W(n)*.02,W(reflect(d,n))); float sp=pow(sat(dot(W(reflect(d,n)),normalize(vec3(-.42,.78,.46)))),160.)*2.2;
  vec3 r=refract(d,n,.74); vec3 ex=(sign(r)*uH-vP)/r; float tE=min(ex.x,min(ex.y,ex.z)); vec3 q=vP+r*tE; vec3 en=tE==ex.x?vec3(-sign(r.x),0.,0.):tE==ex.y?vec3(0.,-sign(r.y),0.):vec3(0.,0.,-sign(r.z));
  vec3 tau=vec3(0.),glow=vec3(0.); bool in1=false; if(uHas>.5){ vec3 po=(uToP*vec4(vP,1.)).xyz,pd=mat3(uToP)*r; float sc=length(pd); pd/=sc; float lim=tE*sc; vec2 s=slab(po,pd,bbLo,bbHi); float t=max(s.x,0.); if(s.x<s.y&&t<lim) for(int i=0;i<40;i++){ vec3 p=po+pd*t; float m=map(p); if(m<.002){ in1=true; vec3 nn=nrm(p); if(dot(nn,pd)>0.) nn=-nn; float f=pow(1.-sat(-dot(nn,pd)),3.); tau+=vec3(.45,.8,.5)*pow(f,.6); glow+=cHor*f*.5+cLight*pow(sat(dot(nn,normalize(vec3(-.42,.78,.46)))),30.)*.22; inside(p,refract(pd,nn,.9),lim-t,tau,glow); break; } t+=m*.9; if(t>min(s.y,lim)) break; } }
  vec3 x=refract(r,en,1.35); float al; vec3 bg; bool par=abs(dot(en,n))>.9; if(dot(x,x)<.1){ vec3 r2=reflect(r,en); ex=(sign(r2)*uH*1.001-q)/r2; float t2=min(ex.x,min(ex.y,ex.z)); bg=mix(sky(normalize(W(r2)*vec3(1.,.5,1.)+vec3(0.,.22,0.)))*.50,cWater*.6,.35); al=.90; } else { bg=uMir>.5?cWater:seen((modelMatrix*vec4(q,1.)).xyz,W(x)); al=par?.34:.86; }
  float v1=textureLod(tStone,vP.xy*.23+vP.z*.11+.3,2.).r,v2=textureLod(tStone,q.xy*.31-.2,2.5).r; float veil=smoothstep(.45,.95,v1*.6+v2*.6)*.42+.10; vec3 ice=mix(cHor,cTop,.25)*1.06; bg=mix(bg*mix(vec3(.80,.90,.86),vec3(1.),.3),ice,veil); al=max(al,veil);
  if(in1){ bg=mix(bg*exp(-tau*1.5),cHor*exp(-tau*1.2)*.5,.18); al=1.; } bg+=glow*(.4+.6*uShow); float ed=1.-smoothstep(.90,.992,max(abs(n.x),max(abs(n.y),abs(n.z)))); bg+=ed*(cLight*.28+cHor*.10); al=max(al,ed*.8);
  if(uEtch>.004&&vN.z>.5){ vec2 e=etch(vP.xy),e2=etch(vP.xy+vec2(.007,-.009)); float g=step(e.y,uEtch),w=min(fwidth(e.x),.006)+.0005,l=smoothstep(.0085+w,.0085-w,abs(e.x))*g,l2=smoothstep(.0085+w,.0085-w,abs(e2.x))*step(e2.y,uEtch),tip=exp(-abs(e.y-uEtch)*42.)*step(uEtch,.999)*g; float fr=smoothstep(.0,-.16,e.x)*step(e.x,0.)*0.;
    float near=smoothstep(.055,.0,abs(e.x)),hot=sat(uGlowE*.9+tip*1.6+uNight); vec3 hc=mix(cPulse,vec3(3.2,.10,.22),uBad);
    bg=mix(bg,cHor*1.5,l2*(1.-l)*.8*(1.-uNight)); bg=mix(bg,mix(vec3(.16,.045,.12),hc,max(hot*.72,uBad)),l*.94); bg+=hc*(l*(tip*5.+uGlowE*.45)+near*near*(tip*1.1+uGlowE*.16)); al=max(al,max(l,l2*.8)); al=max(al,sat(near*near*(tip+uGlowE*.35))); }
  bg+=cPulse*uHov*(.05+ed*.5); al=max(al,uHov*.2); vec3 col=bg+sp; float A=al+(1.-al)*F; col=(col*al+R*F)/max(A,.001); float dist=length(wp-uCam),hz=1.-exp(-max(dist-8.,0.)*.016); col=mix(col,cHor,hz*.7); A=mix(A,.85,hz*.4);
  if(uMir>.5){ A*=.40*exp((wp.y-WY)*.55); } A*=uShow; O=vec4(tone(col)*A,A); }`;

export const quadV = /* glsl */`in vec3 position; out vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.,1.); }`;
export const worldF = COMMON + /* glsl */`in vec2 vU; out vec4 O; uniform mat4 uIVP; vec3 tn(vec3 c){ return 1.-exp(-max(c,0.)*1.32); } int kind(vec3 d){ if(d.y<0.){ float z=uCam.z-d.z*uCam.y/d.y; if(z<uFront&&z>uBack) return 1; } if(uCam.z>uFront&&d.z<0.&&uCam.y+d.y*(uFront-uCam.z)/d.z<0.) return 2; return d.y<0.?3:4; } void main(){ vec4 a=uIVP*vec4(vU,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); float t; vec3 c=world(uCam,d,t); vec3 X=dFdx(d),Z=dFdy(d),a1=d+X*.375+Z*.125,a2=d-X*.125+Z*.375,a3=d-X*.375-Z*.125,a4=d+X*.125-Z*.375; int k=kind(d); if(kind(a1)!=k||kind(a2)!=k||kind(a3)!=k||kind(a4)!=k){ float u; c=-log(1.-min((tn(world(uCam,a1,u))+tn(world(uCam,a2,u))+tn(world(uCam,a3,u))+tn(world(uCam,a4,u)))*.25,vec3(.995)))/1.32; } vec4 q=uVP*vec4(uCam+d*min(t,900.),1.); gl_FragDepth=t>900.?1.:sat(q.z/q.w*.5+.5); float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; O=vec4(tone(c)+g*.008,1.); }`;

// baked once: clouds and far hills; stone grain
const NOISE = /* glsl */`float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }`;
export const skyF = /* glsl */`precision highp float; in vec2 vU; out vec4 O; ${NOISE} void main(){ float a=vU.x*3.14159265,e=vU.y*1.5707963; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); vec3 q=vec3(d.x,d.y*3.4,d.z)*2.3+vec3(40.); float w=fb(q*.8+9.),c=fb(q+w*1.5),l=fb(q+w*1.5+vec3(-.12,.35,-.16)); float cl=smoothstep(.46,.72,c); vec3 f=vec3(cos(a),0.,sin(a))*3.+vec3(30.); float r1=.006+.24*pow(fb(f*1.9),2.3)+.012*fb(f*22.),r2=.002+.13*pow(fb(f*2.9+5.),2.4)+.008*fb(f*34.); float m=max(smoothstep(r1+.002,r1-.002,e)*.55,smoothstep(r2+.002,r2-.002,e))*step(-.02,e); O=vec4(cl,sat(.5+(c-l)*3.5),m,smoothstep(r2+.002,r2-.002,e)); }`.replace("out vec4 O;", "out vec4 O;\n#define sat(x) clamp(x,0.,1.)\n");
export const stoneF = /* glsl */`precision highp float; in vec2 vU; out vec4 O; ${NOISE} float tf(vec2 u,float s){ vec2 a=u*6.2831853; vec3 p=vec3(cos(a.x)*(2.+cos(a.y)),sin(a.x)*(2.+cos(a.y)),sin(a.y)*1.4)*s+vec3(50.); return fb(p); }
float ht(vec2 u){ return tf(u,1.1)*.55+tf(u,5.)*.35+tf(u,19.)*.2; } void main(){ vec2 u=vU*.5+.5; float h=ht(u),e=1./512.; float v=tf(u,2.2),vein=1.-smoothstep(0.,.035,abs(v-.5)); float pit=smoothstep(.60,.74,tf(u,30.)); O=vec4(h-vein*.07,pit,.5+(ht(u+vec2(e,0.))-h)*9.,.5+(ht(u+vec2(0.,e))-h)*9.); }`;

// coloured shadow on the stone: a ray from each point to the sun, through each piece
export const shadeF = COMMON + /* glsl */`in vec2 vU; out vec4 O; uniform sampler3D tS; uniform vec3 bMin,bSz,dyeA,dyeB; uniform mat4 uInv[8]; uniform vec4 uPA[56]; uniform int uCount; uniform float uGrow; uniform vec4 uTurn; uniform float uFade;
vec3 tw(vec3 p){ float w=smoothstep(.66,1.04,p.y)*smoothstep(-.3,.2,p.x),a=uTurn.x*w; vec3 q=p-vec3(.4,0.,0.); float c=cos(a),s=sin(a); return vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x)+vec3(.4,0.,0.); }
void main(){ vec3 g=vec3(uShR.x+(vU.x*.5+.5)*uShR.z,.0,uShR.y+(vU.y*.5+.5)*uShR.w); vec3 T=vec3(1.); float near=9.; for(int k=0;k<uCount;k++){ vec3 o=(uInv[k]*vec4(g,1.)).xyz,d=normalize(mat3(uInv[k])*uSun); vec3 a=(bMin-o)/d,b=(bMin+bSz-o)/d,m=min(a,b),M=max(a,b); float t=max(max(max(m.x,m.y),m.z),0.),e=min(min(M.x,M.y),M.z); if(t>e) continue; float L=0.,cl=9.; vec3 tau=vec3(0.); for(int i=0;i<30;i++){ vec3 p=o+d*t,q=tw(p); float s=textureLod(tS,clamp((q-bMin)/bSz,0.,1.),0.).r-uGrow; if(uCount>1) for(int j=0;j<7;j++) s=max(s,dot(p,uPA[k*7+j].xyz)-uPA[k*7+j].w); cl=min(cl,s/(.02+.055*t)); float st=s<0.?max(-s*.6,.035):max(s*.9,.012); if(s<0.){ L+=st; tau+=st*smoothstep(0.,.08,-s)*mix(dyeA,dyeB,smoothstep(-.20,.34,-q.x*.78+(q.y-.62)*.5)); } t+=st; if(t>e) break; }
    float h=smoothstep(1.,-.6,cl); vec3 c=mix(vec3(.34),exp(-tau*.8)*.46+.06,step(.001,L)); T*=mix(vec3(1.),c,h*uFade); } O=vec4(T,1.); }`;
// light paths: each point is one ray of sunlight, bent twice by the bird, drawn where it lands
export const photonV = COMMON + /* glsl */`in vec3 position; uniform sampler3D tS; uniform vec3 bMin,bSz,dyeA,dyeB; uniform mat4 modelMatrix,uInv0; uniform vec4 uTurn; uniform float uEta,uSize; uniform int uCh; out vec3 vC;
vec3 tw(vec3 p){ float w=smoothstep(.66,1.04,p.y)*smoothstep(-.3,.2,p.x),a=uTurn.x*w; vec3 q=p-vec3(.4,0.,0.); float c=cos(a),s=sin(a); return vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x)+vec3(.4,0.,0.); }
float mp(vec3 p){ vec3 u=(tw(p)-bMin)/bSz,v=clamp(u,.006,.994); return textureLod(tS,v,0.).r+length((u-v)*bSz); } vec3 nr(vec3 p){ vec2 e=vec2(.02,-.02); return normalize(e.xyy*mp(p+e.xyy)+e.yyx*mp(p+e.yyx)+e.yxy*mp(p+e.yxy)+e.xxx*mp(p+e.xxx)); }
void main(){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; vC=vec3(0.); vec3 d=normalize(mat3(uInv0)*-uSun),u=normalize(cross(d,vec3(0.,1.,0.))),v=cross(u,d),o=vec3(-.12,.68,0.)+(u*position.x*1.34+v*position.y*.95)-d*2.4; float t=1.; bool h=false; for(int i=0;i<34;i++){ float m=mp(o+d*t); if(m<.003){h=true;break;} t+=m*.9; if(t>4.) break; } if(!h) return; vec3 p=o+d*t,n=nr(p),r=refract(d,n,1./uEta); vec3 tau=vec3(0.); t=.03; for(int i=0;i<24;i++){ vec3 q=p+r*t; float m=-mp(q); if(m<.002) break; float st=max(m*.9,.01); vec3 w=tw(q); tau+=st*smoothstep(0.,.085,m)*mix(dyeA,dyeB,smoothstep(-.20,.34,-w.x*.78+(w.y-.62)*.5)); t+=st; } p+=r*t; vec3 m=-nr(p),x=refract(r,m,uEta); if(dot(x,x)<.1) return; vec3 wp=(modelMatrix*vec4(p,1.)).xyz,wd=normalize(mat3(modelMatrix)*x); if(wd.y>-.03) return; vec3 g=wp-wd*wp.y/wd.y; vec2 c=(g.xz-uShR.xy)/uShR.zw*2.-1.; gl_Position=vec4(c,0.,1.); gl_PointSize=uSize; vec3 ch=uCh==0?vec3(1.,0.,0.):uCh==1?vec3(0.,1.,0.):vec3(0.,0.,1.); vC=ch*exp(-tau*.55); }`;
export const photonF = /* glsl */`precision highp float; in vec3 vC; out vec4 O; uniform float uE; void main(){ vec2 q=gl_PointCoord*2.-1.; O=vec4(vC*uE*max(0.,1.-dot(q,q)),1.); }`;
export const blurF = /* glsl */`precision highp float; in vec2 vU; out vec4 O; uniform sampler2D tA,tB; uniform vec2 uD; uniform float uMix; void main(){ vec2 u=vU*.5+.5; vec3 s=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.14); s+=k*texture(tA,u+uD*float(i)).rgb; w+=k; } O=vec4(s/w+(uMix>0.?texture(tB,u).rgb*uMix:vec3(0.)),1.); }`;
