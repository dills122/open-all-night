// One way of lighting everything, and the colors of every hour.
import * as T from 'three';
import { clamp, mix, ramp } from './kit.js';
import { sun, moon, towards } from './heavens.js';
const hex = (h) => new T.Color(h);
//        sun height, overhead, horizon, near the sun, light from above, from below, sunlight, how strong
const HOURS = [
  [-20, '#070f1f', '#13243a', '#17293c', '#1d3557', '#0d1822', '#000000', 0], [-12, '#0c1a33', '#20385a', '#33506f', '#2a4670', '#13202e', '#000000', 0], [-7, '#1a2f5a', '#465b86', '#9a6f7a', '#4a6596', '#26344a', '#000000', 0],
  [-3, '#304c80', '#8e87a0', '#ef9a66', '#6f84b0', '#4a4a5c', '#ff8a4a', .0], [0, '#4a6c9e', '#c7a79c', '#ffb468', '#8c9cc0', '#6b6460', '#ff9a55', .7], [5, '#6590c0', '#d9c6b0', '#ffd595', '#a4b4d0', '#8a7f70', '#ffc282', 1.7], [14, '#6c9fd0', '#d3dcdc', '#ffedc8', '#b0c4dc', '#9a9384', '#ffe2b4', 2.3], [60, '#4f8fcf', '#c4dcea', '#fff6e0', '#b8d0ea', '#a8a294', '#fff2d8', 2.7],
].map(([h, ...c]) => [h, ...c.slice(0, 6).map(hex), c[6]]);
export const U = {
  uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color() }, uUp: { value: new T.Color() }, uDn: { value: new T.Color() }, uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uGlow: { value: new T.Color() }, uGlowDir: { value: new T.Vector3() },
  uRoom: { value: 1 }, uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uT: { value: 0 }, uFog: { value: 0 }, uCloud: { value: .4 }, uFront: { value: 0 }, uFrontA: { value: new T.Color('#0f3a29') }, uFrontB: { value: new T.Color('#0f3a29') }, uLit: { value: new Float32Array(32) }, uStars: { value: 0 }, uMoonDir: { value: new T.Vector3() }, uMoon: { value: new T.Vector3() }, uWind: { value: .3 }, uTide: { value: 0 },
  uLampP: { value: [] }, uLampC: { value: [] }, uPend: { value: [] }, uSunMap: { value: null }, uSunMat: { value: new T.Matrix4() }, uSpillMap: { value: null }, uSpillMat: { value: new T.Matrix4() }, uSpillPos: { value: new T.Vector3(1.6, 3.15, -3.4) }, uSpill: { value: 1 }, uRefl: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uClip: { value: 0 }, uEye: { value: new T.Vector3() }, uHead: { value: new T.Vector4(0, 0, 0, 0) }, uCandle: { value: 0 }, uDrift: { value: new T.Vector4() },
};
export const LAMPS = 9, PENDANTS = 6; for (let i = 0; i < LAMPS; i++) { U.uLampP.value.push(new T.Vector4(0, -50, 0, 0)); U.uLampC.value.push(new T.Color(0, 0, 0)); } for (let i = 0; i < PENDANTS; i++) U.uPend.value.push(new T.Vector4(0, -50, 0, 0));
const A = new T.Color(), G = (c, k) => { const l = c.r * .3 + c.g * .55 + c.b * .15; return c.lerp(A.setRGB(l * .98, l, l * 1.05), k); };
export function setHour(t, w) {
  const s = sun(t), m = moon(t), h = s.alt; let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1][0] < h) i++; const a = HOURS[i], b = HOURS[i + 1], k = clamp((h - a[0]) / (b[0] - a[0])), c = (j) => a[j].clone().lerp(b[j], k), g = w.cloud * .85, dim = 1 - .35 * w.cloud * ramp(-6, 8, h);
  U.uZen.value.copy(G(c(1), g)).multiplyScalar(dim); U.uHor.value.copy(G(c(2), g)).multiplyScalar(dim); U.uGlow.value.copy(G(c(3), g * .8)).multiplyScalar(dim); U.uUp.value.copy(G(c(4), g * .7)).multiplyScalar(dim); U.uDn.value.copy(G(c(5), g * .5)).multiplyScalar(dim * .8);
  const day = h > -3.2, sd = towards(s), md = towards(m), up = ramp(0, 10, m.alt) * ramp(-3, -9, h) || ramp(0, 10, m.alt) * (1 - ramp(-9, -3, h)); U.uGlowDir.value.set(...sd); U.uMoonDir.value.set(...md); U.uMoon.value.set(m.lit, m.age, (1 - w.cloud * .75) * (1 - ramp(-4, 12, h) * .8));
  U.uSunDir.value.set(...(day ? sd : md)); if (day) U.uSunDir.value.y = Math.max(.03, U.uSunDir.value.y); U.uSunDir.value.normalize(); U.uSunCol.value.copy(day ? c(6) : hex('#6f93c8')).multiplyScalar(day ? mix(a[7], b[7], k) * (1 - ramp(.35, .95, w.cloud) * .93) : .34 * m.lit * up * (1 - w.cloud * .85));
  // on a day of sun and clouds, their shadows come over the street. They go at one speed: if it followed the wind they'd jump whenever it changed
  { const s = t / 1e3 % 86400, wrap = (v) => ((v % 32) + 32) % 32; U.uDrift.value.set(wrap(s * 1.5 / 26), wrap(s * -.35 / 26), .62 * ramp(3, 12, h) * ramp(.14, .32, w.cloud) * (1 - ramp(.55, .78, w.cloud)), mix(.62, .47, ramp(.15, .7, w.cloud))); }
  U.uNight.value = 1 - ramp(-7, 3, h); U.uStars.value = (1 - ramp(-13, -7, h)) * (1 - ramp(.25, .75, w.cloud)); U.uCloud.value = w.cloud; U.uFog.value = w.fog; U.uWind.value = w.wind; return { s, m };
}
const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
const SKY = /* glsl */`
uniform vec3 uZen,uHor,uGlow,uGlowDir,uMoonDir,uMoon;uniform float uCloud,uStars,uT,uWind,uNight,uFog;
vec3 skyCol(vec3 d,bool all){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(clamp(y*2.6,0.,1.),.62));float g=max(dot(normalize(d*vec3(1.,.55,1.)),normalize(uGlowDir*vec3(1.,.55,1.))),0.);c=mix(c,uGlow,(pow(g,5.)*.75+pow(g,40.)*.25)*(1.-smoothstep(.0,.5,y)*.7));
 float m=max(dot(d,uMoonDir),0.);c+=vec3(.55,.68,.9)*uMoon.z*uMoon.x*(pow(m,60.)*.1+pow(m,900.)*.22);
 if(all){vec2 q=vec2(atan(d.x,-d.z)*3.2,y*7.5);float n=fbm(q*vec2(.8,1.7)+vec2(uT*.0009*(.4+uWind),0.)),n2=fbm(q*vec2(1.9,4.1)+7.+vec2(uT*.0014*(.4+uWind),0.));float cl=smoothstep(.72-uCloud*.62,1.02-uCloud*.5,n*.75+n2*.4);vec3 lit=mix(uHor*1.12,uGlow*1.18,pow(g,3.)*.8),dk=mix(uZen,uHor,.45)*.86;vec3 cc=mix(dk,lit,clamp(n2*1.7-.3,0.,1.));cc+=vec3(.3,.38,.5)*uMoon.z*uMoon.x*pow(m,18.)*.3;
  if(uStars>.01){vec2 sq=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*34.;vec2 id=floor(sq),f=fract(sq)-.5;float r=h21(id);if(r>.8){vec2 o=(vec2(h21(id+3.),h21(id+9.))-.5)*.6;float s=smoothstep(.11+.12*fract(r*57.),.0,length(f-o));c+=vec3(.85,.9,1.)*s*uStars*(.3+.9*fract(r*91.))*(1.-cl);}}
  c=mix(c,cc,cl*.9);
  vec3 mx=normalize(cross(uMoonDir,vec3(0,1,0))),my=cross(mx,uMoonDir);vec2 mp=vec2(dot(d,mx),dot(d,my))/.03;float r2=dot(mp,mp);if(m>.9&&r2<1.){float z=sqrt(1.-r2),a=uMoon.y*6.2832;float l=dot(vec3(mp.x,mp.y,z),vec3(sin(a),0.,-cos(a)));float ph=smoothstep(-.06,.14,l);c=mix(c,vec3(1.35,1.3,1.12)*(.86+.2*vn(mp*2.5+4.)),ph*uMoon.z*(1.-cl*.8));}}
 return mix(c,mix(uHor,uZen,.25),uFog*.8*(1.-smoothstep(.1,.6,y)));}`;
export const VERT = /* glsl */`
attribute vec4 aux;varying vec3 vP,vN,vC;varying vec4 vA;uniform float uClip;
#ifdef ONE
uniform vec3 uCol;uniform vec4 uAux;
#endif
#ifdef CROWD
attribute vec3 iCol;attribute vec4 iAux;
#endif
void main(){mat4 mm=modelMatrix;
#ifdef CROWD
mm=modelMatrix*instanceMatrix;
#endif
vec4 w=mm*vec4(position,1.);vP=w.xyz;vN=mat3(mm)*(normal/vec3(dot(mm[0].xyz,mm[0].xyz),dot(mm[1].xyz,mm[1].xyz),dot(mm[2].xyz,mm[2].xyz)));
#ifdef CROWD
vC=iCol;vA=iAux;
#elif defined(ONE)
vC=uCol;vA=uAux;
#else
vC=color;vA=aux;
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = /* glsl */`
precision highp float;varying vec3 vP,vN,vC;varying vec4 vA;
uniform vec3 uSunDir,uSunCol,uUp,uDn,uSpillPos,uEye,uFrontA,uFrontB;uniform float uRoom,uWet,uSnow,uFront,uSpill,uClip,uCandle,uTide;uniform float uLit[32];uniform vec4 uLampP[${LAMPS}];uniform vec3 uLampC[${LAMPS}];uniform vec4 uPend[${PENDANTS}];uniform sampler2D uSunMap,uSpillMap,uRefl;uniform mat4 uSunMat,uSpillMat;uniform vec2 uRes;uniform vec4 uHead;
#ifdef MAP
uniform sampler2D uMap;varying vec2 vUv;
#endif
${NOISE}${SKY}
// Keep the same nine depth samples, but move their weights continuously
// as the sun slides between texels. The centre tap stays at half per axis.
float pcf(sampler2D m,vec3 q,float px,float bias){
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;
  vec2 f=fract(q.xy/px);
  vec3 wx=vec3(1.-f.x,1.,f.x),wy=vec3(1.-f.y,1.,f.y);
  float s=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 offset=vec2(i,j);
    float z=texture2D(m,q.xy+offset*px).r;
    s+=wx[i+1]*wy[j+1]*smoothstep(q.z-1.25*bias,q.z-.75*bias,z);
  }
  return s*.25;
}
float win(vec2 q,vec4 r){return smoothstep(r.x-.12,r.x+.12,q.x)*smoothstep(r.z+.12,r.z-.12,q.x)*smoothstep(r.y-.1,r.y+.1,q.y)*smoothstep(r.w+.1,r.w-.1,q.y);}
vec3 warm(){return mix(vec3(1.,.74,.42),vec3(1.,.52,.2),uCandle);}
vec3 room(vec3 p,vec3 n){vec3 l=warm()*(.30+.12*n.y+.08*n.z)*uRoom;for(int i=0;i<${PENDANTS};i++){vec4 q=uPend[i];vec3 d=q.xyz-p;float r=dot(d,d);l+=warm()*q.w*max(dot(n,d)/sqrt(r+.01)*.75+.25,0.)/(.55+r*.62);}
 float f=exp(min(p.z,0.)*.42);return l+uUp*f*(.35+.65*max(n.z*.7+n.y*.3,0.))*1.1;}
uniform vec4 uDrift;float puff(vec2 i){i=mod(i,32.);vec3 p=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float billow(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(puff(i),puff(i+vec2(1.,0.)),f.x),mix(puff(i+vec2(0.,1.)),puff(i+vec2(1.,1.)),f.x),f.y);}
float clouded(vec3 p){if(uDrift.z<.01)return 1.;vec2 q=(p.xz-uSunDir.xz/max(uSunDir.y,.25)*p.y)/26.-uDrift.xy;float n=billow(q)*.65+billow(q*2.+7.)*.25+billow(q*4.+3.)*.1;return 1.-uDrift.z*smoothstep(uDrift.w,uDrift.w+.12,n);}
vec3 street(vec3 p,vec3 n,out float sh){vec4 q=uSunMat*vec4(p+n*.05,1.);sh=pcf(uSunMap,q.xyz/q.w*.5+.5,1./2048.,.0012)*clouded(p);vec3 l=mix(uDn,uUp,n.y*.5+.5)+uSunCol*max(dot(n,uSunDir),0.)*sh;
 for(int i=0;i<${LAMPS};i++){vec4 a=uLampP[i];vec3 d=a.xyz-p;float r=dot(d,d);l+=uLampC[i]*max(dot(n,d)/sqrt(r+.01)*.8+.2,0.)/(1.+r*a.w);}
 if(uSpill>.001){vec3 d=uSpillPos-p;float r=length(d);float m=0.;if(p.z>.02){float k=p.z/(p.z-uSpillPos.z);m=win((p+d*k).xy,vec4(-4.,.55,7.9,3.3));}else if(p.x<-4.2){float k=(-4.2-p.x)/(uSpillPos.x-p.x);m=win((p+d*k).zy,vec4(-5.4,.55,-.1,3.3));}
  if(m>.001){vec4 s=uSpillMat*vec4(p,1.);if(s.w>0.)m*=pcf(uSpillMap,s.xyz/s.w*.5+.5,1./1024.,.0009);}
  float near=p.z>0.?length(vec2(max(max(-4.-p.x,p.x-7.6),0.),p.z)):length(vec2(max(-4.2-p.x,0.),max(-5.4-p.z,0.)));
  l+=warm()*uSpill*(m*max(dot(n,d)/r*.8+.2,0.)*2.7/(1.+r*r*.028)+.34*exp(-near*.42)*(.55+.45*max(-n.z,0.)+.3*n.y)*smoothstep(4.6,.8,p.y));}
 if(uHead.w>.001){vec3 d=p-uHead.xyz;float a=d.x;l+=vec3(1.,.93,.75)*uHead.w*smoothstep(.0,4.,a)*exp(-a*.13)*exp(-abs(d.z)/(1.+a*.35))*.8;}
 return l;}
void main(){if(uClip>.5&&vP.y<.17)discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 p=vP,b=vC;float hint=vA.x,glow=vA.y,k=vA.w;vec3 v=normalize(uEye-p);float dist=length(uEye-p);
#ifdef MAP
vec4 tx=texture2D(uMap,vUv);b=tx.rgb*vC;if(tx.a<.35)discard;
#endif
 float m1=vn(p.xy*1.3+p.z*1.7),m2=vn(p.xz*.8+p.y*2.3+9.);b*=.86+.16*m1+.12*m2;
 if(k>4.5&&k<5.5){b=mix(uFrontA,uFrontB,step(p.x+vn(p.xy*3.)*.5,mix(-6.,10.,uFront)))*(.88+.2*m1);}
 bool in_=p.x>-4.12&&p.x<8.&&p.z<0.02&&(p.z>-7.||p.x>4.7&&p.z>-8.7)&&p.y<3.8;vec3 l;float sh=1.;
 if(in_)l=room(p,n);else l=street(p,n,sh);
 vec3 c=b*l;
 if(vA.z>.5&&uSnow>.01&&!in_){float s=smoothstep(.55-uSnow*.5,.75-uSnow*.35,n.y*.9+(m1-.5)*.22)*smoothstep(0.,.25,uSnow+m2*.2-.08);c=mix(c,vec3(.86,.9,.97)*l,s);}
 if(k>.5&&k<1.5){ // the street
  float pud=smoothstep(.62-uWet*.42,.8-uWet*.36,fbm(p.xz*vec2(.33,.62)+3.))*smoothstep(.05,.4,uWet);float w=max(uWet*.62,pud);c*=1.-.42*uWet;
  if(w>.01&&!in_){vec2 uv=gl_FragCoord.xy/uRes;float r=(1.-pud*.85);vec2 j=vec2((vn(p.xz*vec2(3.,9.))-.5)*.012,(vn(p.xz*vec2(5.,2.)+uT*.02)-.5)*.02)*(.4+r);vec3 rf=vec3(0.);for(int i=0;i<7;i++){float a=(float(i)-1.5)/7.;rf+=min(texture2D(uRefl,uv+j+vec2(0.,-a*(.02+.075*r))).rgb,vec3(3.));}rf/=7.;float fr=.34+.66*pow(1.-max(dot(n,v),0.),2.2);c=mix(c,rf*.95,clamp(w*fr*1.7,0.,.93)*(1.-uSnow*.8));}
  float s=smoothstep(.72-uSnow*.75,.9-uSnow*.55,m2*.5+m1*.3+.22*fbm(p.xz*2.));if(uSnow>.02)c=mix(c,vec3(.8,.85,.94)*l,s*smoothstep(.02,.2,uSnow)*.95);}
 if(k>1.5&&k<2.5){ // the harbor
  vec2 q=p.xz*vec2(.16,.62);float a=fbm(q+vec2(uT*.03,uT*.05)),e=fbm(q*2.7-vec2(uT*.05,0.));vec3 rd=reflect(-v,normalize(vec3((a-.5)*.34,1.,(e-.5)*.42)));rd.y=abs(rd.y);vec3 s=skyCol(normalize(rd),false);c=mix(vec3(.012,.035,.045)+uUp*.08,s,.35+.6*pow(1.-max(v.y,0.),4.));c*=.84+.32*e;hint=.004;
  for(int i=3;i<${LAMPS};i++){vec4 g=uLampP[i];if(g.y<-40.)continue;vec2 to=normalize(g.xz-uEye.xz),pe=p.xz-uEye.xz;float al=dot(pe,to),ac=pe.x*to.y-pe.y*to.x,D=length(g.xz-uEye.xz);if(al<D+4.){float wd=.35+(D-al)*.03;c+=uLampC[i]*.5*exp(-ac*ac/(wd*wd))*smoothstep(.45,.62,e*.6+a*.5)*exp(-(D-al)*.02);}}
  vec3 md=normalize(uMoonDir.y>0.&&uSunCol.b>uSunCol.r?uMoonDir:uGlowDir);vec2 to=normalize(md.xz),pe=p.xz-uEye.xz;float ac=pe.x*to.y-pe.y*to.x,al=dot(pe,to);if(al>0.)c+=uSunCol*exp(-ac*ac/(al*al*.006))*smoothstep(.55,.72,e*.6+a*.5)*smoothstep(-.1,.05,md.y)*.8;}
 if(k>2.5&&k<3.5){c=b*(l+uSunCol*.35*sh*max(dot(-v,uSunDir),0.));} // leaves
 if(k>3.5&&k<4.5){float on=uLit[int(glow+.5)];vec3 s=skyCol(normalize(reflect(-v,n)+vec3(0.,.25,0.)),false);c=mix(b*l*.4+s*.45,vec3(1.,.55,.2)*(.62+.35*m1)*(.6+.5*smoothstep(-1.,1.,vN.y)),on*.92);glow=0.;}
 else c+=b*glow;
 float fd=in_?0.:1.-exp(-(max(dist-12.,0.)*.0011+max(dist-15.,0.)*uFog*.05));c=mix(c,mix(uHor,uGlow,.15)*(1.+.0*dist),fd);
 gl_FragColor=vec4(c,hint<0.?0.:clamp(hint,.004,1.));
#ifdef MAP
 gl_FragColor.a=0.;
#endif
}`;
const base = (o = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms ?? {}) }, defines: o.defines ?? {}, vertexShader: o.vert ?? VERT, fragmentShader: FRAG, vertexColors: !o.defines, side: T.DoubleSide, blending: T.NoBlending });
export const INK = base();
/** for crowds of small parts: every part brings its own color */
export const PARTS = base({ defines: { CROWD: 1 } });
/** for things that move about: one color each */
export const ink = (color, { h = -1, g = 0, s = 0, k = 0 } = {}) => base({ defines: { ONE: 1 }, uniforms: { uCol: { value: hex(color) }, uAux: { value: new T.Vector4(h, g, s, k) } } });
/** something drawn or written */
export const card = (map, { g = 0, tint = '#ffffff' } = {}) => base({ defines: { ONE: 1, MAP: 1 }, uniforms: { uCol: { value: hex(tint) }, uAux: { value: new T.Vector4(-1, g, 0, 0) }, uMap: { value: map } }, vert: VERT.replace('void main(){', 'varying vec2 vUv;void main(){vUv=uv;') });
export const skyMat = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, depthWrite: false, blending: T.NoBlending, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `precision highp float;varying vec3 vD;${NOISE}${SKY}void main(){vec3 d=normalize(vD);gl_FragColor=vec4(skyCol(d,true),d.y>.0?.004+.03*(1.+sin(d.x*9.)):.004);}` });
/** glass: what the sky leaves on it */
export const glassMat = new T.ShaderMaterial({ uniforms: { ...U, uMist: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: 'varying vec3 vP,vN;varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `precision highp float;varying vec3 vP,vN;varying vec2 vUv;uniform vec3 uEye;uniform float uMist,uClip,uRoom;${NOISE}${SKY}void main(){if(uClip>.5&&vP.y<.17)discard;vec3 v=normalize(uEye-vP),n=normalize(vN);float f=.05+.5*pow(1.-abs(dot(v,n)),3.);vec3 s=skyCol(normalize(reflect(-v,n)+vec3(0.,.12,0.)),false);float st=smoothstep(.45,.6,fract(vP.x*.21-vP.y*.17+.1))*smoothstep(.8,.62,fract(vP.x*.21-vP.y*.17+.1));vec3 c=s*(f+.06*st);float m=uMist*smoothstep(.95,.0,(vP.y-.75)/1.5+.35*vn(vP.xy*1.8)-.1);c+=vec3(1.,.8,.55)*m*.16*uRoom;gl_FragColor=vec4(c,m*.26+f*.3);}` });
const dv = 'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}';
export const depthMat = new T.ShaderMaterial({ vertexShader: dv, fragmentShader: 'void main(){gl_FragColor=vec4(gl_FragCoord.z,0.,0.,1.);}', side: T.DoubleSide, blending: T.NoBlending });
