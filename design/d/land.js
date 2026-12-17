// The landscape: one fragment shader for sky, downs, fields and ground, instanced grass, and sprites for trees and poles.
const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 R;uniform float S,cam,T,gy,rain,night,wind;uniform vec3 P[15];uniform vec4 sun;uniform sampler2D N,W;uniform vec2 ptr;uniform float SW;
#define skyT P[0]
#define skyB P[1]
#define cloud P[2]
#define skyL P[3]
#define fA P[4]
#define fB P[5]
#define fC P[6]
#define far P[7]
#define gr P[8]
#define gd P[9]
#define ink P[10]
#define hl P[11]
#define sunC P[12]
float h1(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(vec2 p){return texture(N,p/256.).r;}
float n2(vec2 p){return texture(N,p/256.).g;}
float fb(vec2 p){return n1(p)*.55+n2(p*2.1+17.)*.28+n1(p*4.3+41.)*.17;}
// one engraved line system. v counts lines, u runs along them. The thickness comes from the weights of the bird model.
float ln(float v,float u,float w){float i=floor(v+.5),d=abs(v-i),aa=max(fwidth(v),1e-4);aa=min(aa,.5);
  float k=texture(W,vec2(u/900.,(i+.5)/64.)).r;w*=.35+1.5*k;return (1.-smoothstep(w-aa*.6,w+aa*.6,d))*smoothstep(.62,.3,aa);}
vec3 wash(vec3 c,vec2 p,float k){float g=texture(N,p/190.).b,f=fb(p*.55);return c*(1.+(g-.5)*.10*k)*(1.+(f-.5)*.26*k);}
float hillY(float x,int k){
  if(k==0)return gy-150.-34.*sin(x*.0031+.6)-18.*sin(x*.0079+2.)-7.*sin(x*.019);
  if(k==1)return gy-96.-28.*sin(x*.0024+2.2)-15.*sin(x*.0061+.4)-4.*sin(x*.021+1.);
  return gy-46.-17.*sin(x*.0027+4.6)-9.*sin(x*.0083+1.2);}
vec3 fields(vec2 q,float d,int k,vec2 p){ // q.x world x in the layer, d depth below the ridge
  float fk=float(k),sc=k==0?.6:k==1?.85:1.25,z=log2(1.+d/(16.*sc));
  float wob=(n1(vec2(q.x*.35,fk*60.))-.5)*.5;float row=floor(z*.95+wob+fk*.37),rf=fract(z*.95+wob+fk*.37);
  float cw=(150.+row*85.)*sc,sk=(h1(row+fk*9.)-.5)*1.8;float a=(q.x+d*sk)/cw+h1(row*3.+fk)*7.;float ci=floor(a),cf=fract(a);
  float id=h2(vec2(ci,row+fk*17.)),id2=h2(vec2(ci+9.,row+fk*31.));
  vec3 c=id<.36?fA:id<.66?fB:id<.86?fC:mix(fA,fB,.5);c=mix(c,far,k==0?.62:k==1?.22:0.);c=wash(c,p,1.);
  float m=0.;vec3 lc=mix(hl,c,k==0?.45:k==1?.2:.05);
  if(id2<.42){float ang=(h2(vec2(row,ci+4.))-.5)*2.4;float u=(q.x-(ci+.5)*0.)+d*ang;m=ln(u/(5.2*sc+d*.02),d*3.+ci*70.,.15+.10*id);}
  else if(id2<.7){float u=d+7.*sin(q.x*.011+ci)+ (n1(vec2(q.x*.6,d))-.5)*5.;m=ln(u/(4.4*sc),q.x,.17);}
  else if(id2<.86){vec2 g=vec2((q.x+d*.4)/(9.*sc),d/(6.*sc));g.x+=.5*mod(floor(g.y),2.);vec2 gi=floor(g),gf=fract(g)-.5;float r=h2(gi+fk);m=step(.28,r)*(1.-smoothstep(.06,.16,abs(gf.x+gf.y*.6)))*step(abs(gf.y),.32);}
  else {m=ln((q.x*.7+d*1.6)/(6.*sc),q.x,.1)*.8;}
  c=mix(c,lc,m*(k==0?.5:.72));
  // hedges between the fields
  float hb=min(cf,1.-cf)*cw/(1.+abs(sk)*.5),hr=min(rf,1.-rf)*12.*sc*(1.+z);
  float hn=n2(vec2(q.x*1.6,d*1.6))*6.*sc;float hd=min(hb-hn*(k==0?.25:.5),hr-hn*(k==0?.2:.42));float hm=1.-smoothstep(.3,1.4,hd);
  vec3 hc=mix(mix(gd,ink,.35),far,k==0?.55:k==1?.2:0.);c=mix(c,hc,hm*.85);
  return c;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/S;vec2 V=R/S;float hor=gy-120.;
  // sky
  float t=clamp(p.y/hor,0.,1.2);float dusk=smoothstep(.1,.35,night)*(1.-smoothstep(.4,.8,night));float wv=fb(vec2(p.x+cam*.05,p.y*2.)*.5);
  vec3 c=mix(skyT,skyB,smoothstep(.05+.42*dusk,1.05,t+(wv-.5)*.35));c=wash(c,p+vec2(cam*.05,0.),.75);
  vec2 sp=p-sun.xy;float sd=length(sp);
  float rays=0.;if(sun.w>0.){float an=atan(sp.y,sp.x);float gl=exp(-max(sd-sun.z,0.)/(sun.z*2.2));c=mix(c,sunC,gl*.55*sun.w);
    rays=ln(sd/8.5+.25*sin(an*5.),an*140.,.16*smoothstep(sun.z*5.,sun.z,sd))*smoothstep(sun.z,sun.z+3.,sd);c=mix(c,mix(sunC,skyL,night*.0+.25),rays*.6*sun.w);}
  float qx=fract((p.x+cam)/max(SW,1.))*1.;float calm=SW>1.?smoothstep(-.06,.05,qx)*smoothstep(.56,.36,qx)*smoothstep(gy-60.,gy-190.,p.y):0.;calm=SW>1.?max(calm,smoothstep(.96,1.06,qx)*smoothstep(gy-60.,gy-190.,p.y)):0.;
  float cx=p.x+cam*.07+T*5.;float cl=fb(vec2(cx*.26,p.y*.85+20.))-calm*.10,cl2=fb(vec2(cx*.26-4.,p.y*.85+9.))-calm*.10;
  float cm=smoothstep(.535,.60,cl);float csh=clamp((cl2-cl)*7.,0.,1.)*cm;
  float tone=mix(.20,.06,t)*(1.-cm*.92)*(1.-calm*.45);
  float sl=ln(p.y/7.+.5*sin(cx*.0045+1.)+.35*sin(cx*.013)+(cl-.5)*2.6,cx,tone);
  c=mix(c,skyL,sl*mix(.5,.26,calm));c=mix(c,wash(cloud,p,.6),cm*.72*(1.-.5*rain));
  float ch=ln((cx*.6+p.y)/5.5,cx-p.y,.15*csh+.03*rain*cm);c=mix(c,skyL,ch*.75*cm);
  float ce=smoothstep(.52,.535,cl)*(1.-smoothstep(.535,.55,cl));c=mix(c,skyL,ce*.35*n2(vec2(cx*2.,p.y*3.)));
  if(night>.02){vec2 g=floor((p+vec2(cam*.03,0.))/46.);vec2 gp=(fract((p+vec2(cam*.03,0.))/46.)-.5)*46.;float r=h2(g);if(r>.62){vec2 of=(vec2(h1(r*91.),h1(r*37.))-.5)*26.;vec2 q=abs(gp-of);float sz=1.5+3.5*h1(r*7.);sz*=.8+.2*sin(T*1.7+r*60.);float st=max(0.,1.-(q.x*q.y*3.+ (q.x+q.y)*.55)/sz);c=mix(c,vec3(1.,.95,.8),smoothstep(0.,.35,st)*night*(1.-cm*.8)*(1.-calm)*smoothstep(1.,.6,t));}}
  if(sun.w>0.){float e=1.-smoothstep(-.8,.8,sd-sun.z);vec3 dc=sunC;if(night>.3){float sh=smoothstep(-.2,1.,dot(sp/sun.z,normalize(vec2(.8,.5))));dc=wash(sunC,p*1.7,1.2);dc=mix(dc,skyL,ln((sp.x*.35+sp.y)/4.2,sp.x*2.,.05+.22*sh)*.8);float cr=smoothstep(.60,.64,fb(sp*1.3+40.));dc=mix(dc,skyL,cr*.3);}
    c=mix(c,dc,e*sun.w);float ed=1.-smoothstep(.6,1.8,abs(sd-sun.z));c=mix(c,skyL,ed*.6*sun.w);}
  float calm2=SW>1.?max(smoothstep(-.06,.03,qx)*smoothstep(.50,.42,qx),smoothstep(.97,1.05,qx)):0.;
  // downs, back to front
  for(int k=0;k<3;k++){float f=k==0?.18:k==1?.38:.66;vec2 q=vec2(p.x+cam*f+float(k)*777.,p.y);float hy=hillY(q.x,k);
    // trees that stand on the ridge
    if(k>0){float cs=k==1?58.:96.;float ci=floor(q.x/cs);for(float j=-1.;j<=1.;j++){float i=ci+j,r=h1(i+float(k)*55.);if(r>.5){float bx=(i+.2+.6*h1(i*3.1))*cs,br=(k==1?7.:14.)*(.6+1.*h1(i*5.7)),by=hillY(bx,k)-br*.75;vec2 b=p-vec2(bx-cam*f-float(k)*777.,by);float n=(n2(b*2.2+i*31.)-.5)*br*.75;float bd=length(b*vec2(1.,.86))-br+n;
        float cov=1.-smoothstep(-.7,.7,bd);if(cov>0.){vec3 tc=mix(mix(gd,fB,.35+.3*h1(i)),far,k==1?.3:.05);float sh=clamp(dot(b/br,normalize(vec2(.7,.6)))*.5+.45,0.,1.);tc=mix(tc,fA,(1.-sh)*.4);tc=mix(tc,ink,ln((b.x*.8-b.y)/(k==1?3.:3.8),b.y*6.+i*99.,.06+.30*sh*sh)*(k==1?.55:.8));
          tc=mix(tc,ink,(1.-smoothstep(.2,1.5,abs(bd+.6)))*(k==1?.4:.75)*step(.2,n2(b*3.)));c=mix(c,tc,cov);}
        float tr=step(abs(b.x+sin(b.y)*.4),k==1?.8:1.5)*step(0.,b.y)*step(b.y,br*1.5)*step(0.,bd);c=mix(c,ink,tr*.8);}}}
    float d=p.y-hy;if(d>-1.5){vec3 fc=fields(q,max(d,0.),k,p+vec2(cam*f,0.));float sh=exp(-d/10.)*.16;fc=mix(fc,ink,sh);
      float rw=.6+1.7*n2(vec2(q.x*.9,float(k)*40.));float rl=1.-smoothstep(rw*.5-.5,rw*.5+.5,abs(d));fc=mix(fc,mix(ink,far,k==0?.6:k==1?.25:0.),rl*.9);
      c=mix(c,fc,smoothstep(-1.,.4,d));float ms=calm2*(k==0?.62:k==1?.5:.25)*smoothstep(gy-40.,gy-110.,p.y);c=mix(c,mix(skyB,skyT,.25),ms*step(-1.,d));if(k<2)c=mix(c,skyB,.10*(2.-float(k))*smoothstep(60.,0.,d)*.5);}}
  // the near ground that carries the poles
  float wx=p.x+cam,gh=gy-26.-9.*sin(wx*.004+1.)-5.*sin(wx*.011),gd0=p.y-gh;
  if(gd0>-1.){vec3 g=mix(gr,gd,smoothstep(0.,150.,gd0)*.62+(fb(vec2(wx,p.y*2.))-.5)*.5);g=wash(g,vec2(wx,p.y),1.1);
    float gm=ln((gd0+5.*sin(wx*.013)+(n1(vec2(wx,p.y))-.5)*9.)/6.5,wx,.12);g=mix(g,mix(gd,ink,.45),gm*.45*step(.42,n2(vec2(wx*.8,p.y*.3))));
    c=mix(c,g,smoothstep(-1.,.6,gd0));}
  // rain
  if(rain>.01){float r=0.;for(int i=0;i<3;i++){float fi=float(i),s=8.+fi*7.;vec2 q=p+vec2(cam*(.3+.3*fi),0.);float v=(q.x+q.y*.2)/s;float id=floor(v);float hh=h1(id+fi*70.);float y=fract(q.y/(230.+90.*hh)-T*(2.1+hh*1.4+fi*.5)+hh*9.);float w=abs(fract(v)-.5)*s;r+=smoothstep(.9+.3*fi,.15,w)*smoothstep(0.,.12,y)*smoothstep(.2+.08*fi,.13,y)*step(.35,hh)*(.35+.25*fi);}
    c=mix(c,mix(cloud,vec3(1.),.4),clamp(r,0.,1.)*rain*.75);}
  // paper
  float pg=texture(N,p/97.).a,pf=texture(N,p/vec2(310.,41.)).b;c*=1.+(pg-.5)*.085+(pf-.5)*.045;
  o=vec4(c,1.);}`;
const GV = `#version 300 es
in vec2 q;in vec4 s;in float ty;uniform vec2 V;uniform float cam,T,gy,wind,fac;uniform vec2 ptr;uniform sampler2D N;out vec3 v;
void main(){float per=V.x+160.,x=mod(s.x*per*7.-cam*fac,per)-80.,dp=s.y;float y0=mix(gy-34.,V.y+16.,dp);float t=q.x;
  float H=(9.+s.z*30.)*(.55+dp*1.15)*(ty>.5?1.75:1.);float w=ty>.5?(.95+(t>.70?3.6*sin((t-.70)/.30*3.14159):0.)):(1.-t)*(1.3+dp*2.6)+.15;
  float g=textureLod(N,vec2((x+cam)/900.-T*.09,dp*.2+T*.01),0.).r-.45;float lean=(s.w-.5)*16.*(.5+dp)+g*70.*wind*(.5+dp*.7);
  vec2 dpt=vec2(x,y0-H*.6)-ptr;float pd=length(dpt);lean+=sign(dpt.x)*34.*smoothstep(95.,0.,pd);
  float bx=lean*t*t,by=-H*t*(1.-.12*abs(lean)/30.*t);vec2 tg=normalize(vec2(2.*lean*t,-H));vec2 nn=vec2(-tg.y,tg.x);
  vec2 p=vec2(x+bx,y0+by)+nn*q.y*w;v=vec3(fract(s.z*7.3+s.w*3.1),t,ty+dp*.5);gl_Position=vec4(p.x/V.x*2.-1.,1.-p.y/V.y*2.,0.,1.);}`;
const GF = `#version 300 es
precision highp float;in vec3 v;out vec4 o;uniform vec3 P[15];
void main(){vec3 c;float k=v.x;if(v.z>=1.)c=k<.45?mix(P[4],P[6],k*2.):k<.7?P[10]:mix(P[4],P[9],.5);else c=k<.27?mix(P[10],P[9],.25):k<.72?mix(P[9],P[8],(k-.27)*2.2):mix(P[8],P[4],(k-.72)*2.6);
  c=mix(c,P[9],(1.-v.y)*.35);o=vec4(c,1.);}`;
const SV = `#version 300 es
in vec2 q;uniform vec2 V;uniform vec4 r;uniform float sway;out vec2 uv;
void main(){float h=1.-q.y;vec2 p=r.xy+q*r.zw;p.x+=sway*pow(h,1.6);uv=q;gl_Position=vec4(p.x/V.x*2.-1.,1.-p.y/V.y*2.,0.,1.);}`;
const SF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D X,N;uniform vec3 ca,cb,ci;uniform vec4 r;
void main(){vec3 t=texture(X,uv).rgb;if(t.g<.01)discard;float a=t.g,k=clamp(t.r/a,0.,1.),s=clamp(t.b/a,0.,1.);float g=texture(N,uv*r.zw/170.).r;vec3 c=mix(ca,cb,clamp(s*1.25+(g-.5)*.5,0.,1.));c=mix(c,ci,k);o=vec4(c*a,a);}`;
const CF = `#version 300 es
precision mediump float;uniform sampler2D X;uniform vec2 R;out vec4 o;void main(){o=vec4(texture(X,gl_FragCoord.xy/R).rgb,1.);}`;
export class Land {
  constructor(cv, weights) {
    const gl = this.gl = cv.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: false }); if (!gl) throw Error("no webgl2");
    this.cv = cv; const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u, a: n => gl.getAttribLocation(p, n) }; };
    this.bg = mk(VS, FS); this.gp = mk(GV, GF); this.sp = mk(SV, SF); this.cp = mk(VS, CF); this.fb = gl.createFramebuffer(); this.bt = gl.createTexture(); this.age = 99;
    const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
    const vao = fn => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
    const at = (l, n, st = 0, of = 0, dv = 0) => { if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, of); gl.vertexAttribDivisor(l, dv); };
    this.vbg = vao(() => { buf([-1, -1, 3, -1, -1, 3]); at(this.bg.a("a"), 2); });
    const strip = []; for (let i = 0; i <= 7; i++) { strip.push(i / 7, -.5, i / 7, .5); }
    const M = this.M = 4200, g = []; let sd = 5; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const A = []; for (let i = 0; i < M; i++) { const d = Math.pow(r(), 1.25); A.push([r(), d, r(), r(), r() < .075 ? 1 : 0]); } A.sort((a, b) => a[1] - b[1]); A.forEach(a => g.push(...a)); this.split = A.findIndex(a => a[1] > .3);
    const gb = buf(g), qb = buf(strip); const gv = off => vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, qb); at(this.gp.a("q"), 2); gl.bindBuffer(gl.ARRAY_BUFFER, gb); at(this.gp.a("s"), 4, 20, off * 20, 1); at(this.gp.a("ty"), 1, 20, off * 20 + 16, 1); });
    this.vg = [gv(0), gv(this.split)];
    const ss = []; for (let i = 0; i <= 14; i++) ss.push(0, i / 14, 1, i / 14); this.vs = vao(() => { buf(ss); at(this.sp.a("q"), 2); });
    // noise: four smooth tiling fields
    const Z = 256, nz = new Uint8Array(Z * Z * 4), fld = (cells, s) => { let x = s; const rr = () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; const G = Array.from({ length: cells * cells }, rr); return (i, j) => { const u = i / Z * cells, v = j / Z * cells, a = u | 0, b = v | 0, f = u - a, h = v - b, e = t => t * t * (3 - 2 * t), q = (m, n) => G[(n % cells) * cells + m % cells]; return (q(a, b) * (1 - e(f)) + q(a + 1, b) * e(f)) * (1 - e(h)) + (q(a, b + 1) * (1 - e(f)) + q(a + 1, b + 1) * e(f)) * e(h); }; };
    const O = [8, 16, 32, 64, 128].map((c, i) => fld(c, 11 + i * 7)), Q = [8, 16, 32, 64, 128].map((c, i) => fld(c, 91 + i * 5)), W2 = [.5, .25, .13, .07, .05];
    for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) { let a = 0, b = 0; for (let k = 0; k < 5; k++) { a += O[k](i, j) * W2[k]; b += Q[k](i, j) * W2[k]; } const k = (j * Z + i) * 4; nz[k] = Math.min(255, Math.max(0, ((a - .5) * 1.7 + .5) * 255)); nz[k + 1] = Math.min(255, Math.max(0, ((b - .5) * 1.7 + .5) * 255)); nz[k + 2] = (Q[4](i, j) * .6 + O[3](j, i) * .4) * 255; nz[k + 3] = r() * 130 + O[4](i, j) * 125; }
    const tex = (w, h, f, i, d, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
    this.N = tex(Z, Z, gl.RGBA, gl.RGBA, nz, true);
    const ww = new Uint8Array(64 * 64); this.setW = w => { for (let i = 0; i < 4096; i++) ww[i] = Math.min(255, Math.abs(w[i % w.length]) * 900); if (this.W) gl.deleteTexture(this.W); this.W = tex(64, 64, gl.RED, gl.R8, ww, false); }; this.setW(weights);
  }
  sprite(sp) { const gl = this.gl, t = sp.tex || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sp.cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); sp.tex = t; sp.cv = null; return sp; }
  size(w, h, s) { this.cv.width = Math.round(w * s); this.cv.height = Math.round(h * s); this.S = s; this.w = w; this.h = h; this.age = 99;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.bt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.cv.width, this.cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bt, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  draw(o, sprites) {
    const gl = this.gl, { bg, gp, sp } = this; gl.viewport(0, 0, this.cv.width, this.cv.height); gl.disable(gl.BLEND);
    const b = (u, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); };
    // The sky and the fields are the costly part. They are kept in a texture and painted again only when they change.
    const moved = Math.abs(o.cam - (this.lc ?? 1e9)) > .4; if (moved || ++this.age > (o.rain > .02 ? 1 : 5)) { this.age = 0; this.lc = o.cam; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.useProgram(bg.p); gl.uniform2f(bg.u.R, this.cv.width, this.cv.height); gl.uniform1f(bg.u.S, this.S); for (const k of ["cam", "T", "gy", "rain", "night", "SW"]) if (bg.u[k]) gl.uniform1f(bg.u[k], o[k]); gl.uniform4fv(bg.u.sun, o.sun); gl.uniform3fv(bg.u.P, o.P); b(bg.u.N, this.N, 0); b(bg.u.W, this.W, 1);
    gl.bindVertexArray(this.vbg); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.useProgram(this.cp.p); b(this.cp.u.X, this.bt, 0); gl.uniform2f(this.cp.u.R, this.cv.width, this.cv.height); gl.bindVertexArray(this.vbg); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const grass = i => { gl.useProgram(gp.p); gl.uniform2f(gp.u.V, this.w, this.h); gl.uniform1f(gp.u.cam, o.cam); gl.uniform1f(gp.u.T, o.T); gl.uniform1f(gp.u.gy, o.gy); gl.uniform1f(gp.u.wind, o.wind); gl.uniform1f(gp.u.fac, i ? 1.08 : 1); gl.uniform2f(gp.u.ptr, ...o.ptr); gl.uniform3fv(gp.u.P, o.P); b(gp.u.N, this.N, 0); gl.bindVertexArray(this.vg[i]); const m = i ? this.M - this.split : this.split; gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 16, m); };
    grass(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(sp.p); gl.uniform2f(sp.u.V, this.w, this.h); b(sp.u.N, this.N, 1); gl.bindVertexArray(this.vs);
    for (const q of sprites) { b(sp.u.X, q.s.tex, 0); gl.uniform4f(sp.u.r, q.x, q.y, q.s.w, q.s.h); gl.uniform1f(sp.u.sway, q.sway || 0); gl.uniform3fv(sp.u.ca, q.a); gl.uniform3fv(sp.u.cb, q.b); gl.uniform3fv(sp.u.ci, q.i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 30); }
    gl.disable(gl.BLEND); grass(1);
  }
}
