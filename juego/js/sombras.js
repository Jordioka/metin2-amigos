// Materiales: se parte de los de three (luces, niebla y sombras ya resueltas) y se les anade viento, nieve, lluvia, brillo del refino y golpe.
import * as T from '../lib/three.module.js';
import { cal } from './ajustes.js?v=ae94f56d13'; import { PIEL } from './turba.js?v=ae94f56d13';
export const G = { t: { value: 0 }, viento: { value: new T.Vector4(.8, .6, .35, 0) }, noche: { value: 0 }, mojado: { value: 0 }, nevado: { value: 0 }, jugador: { value: new T.Vector3() } };
export const RUIDO = `float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<4;i++){s+=a*ruido(p);p=p*2.03+17.1;a*=0.5;}return s;}`;
const COMUN = `uniform float gT,gNoche,gMojado,gNevado;uniform vec4 gViento;uniform vec3 gJugador;\n` + RUIDO + `
vec3 soplo(vec3 w,float peso,float fase,float t){float r=ruido(w.xz*0.045-gViento.xy*t*0.55)*1.5;vec2 d=gViento.xy*(r*gViento.z)+vec2(sin(t*2.1+fase+w.x*0.7),cos(t*1.7+fase*1.3+w.z*0.7))*0.12*(0.4+gViento.z);return vec3(d.x,-0.25*dot(d,d),d.y)*peso;}`;
export function parchea(m, clave, { uni = {}, vp = '', v = '', fp = '', f = {}, vf = {} } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gT: G.t, gNoche: G.noche, gMojado: G.mojado, gNevado: G.nevado, gViento: G.viento, gJugador: G.jugador }, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMUN + '\n' + vp); for (const [k, x] of Object.entries({ '#include <begin_vertex>': '#include <begin_vertex>\n' + v, ...vf })) s.vertexShader = s.vertexShader.replace(k, x);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMUN + '\n' + fp); for (const [k, x] of Object.entries(f)) s.fragmentShader = s.fragmentShader.replace(k, x);
  }; m.customProgramCacheKey = () => clave; return m;
}
export const Base = (o) => cal.normal ? new T.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o }) : new T.MeshLambertMaterial(o);
/// Lo que queda entre la camara y quien juega se deshace en puntos: un cartel, un tronco o una copa ya no tapan al personaje.
const ESTORBA = `bool estorba(vec3 p){vec3 a=gJugador+vec3(0.0,1.0,0.0)-cameraPosition;float d=length(a);if(d>32.0||d<1.5)return false;a/=d;vec3 q=p-cameraPosition;float t=dot(q,a);if(t<0.02||t>d-0.3)return false;q-=a*t;float k=max(t/d,0.25),v=max(smoothstep(0.75,1.25,length(vec2(length(q.xz)/0.75,q.y/1.2))/k),smoothstep(d-0.6,d-0.3,t));v=mix(0.16,1.0,v);return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))>=v;}`;
const NMV = `varying vec3 vWn;varying vec3 vWp;`, NMF = NMV;
const MUNDO = `{ vec4 wq = vec4(transformed,1.0); vec3 nq = objectNormal;
#ifdef USE_INSTANCING
 wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
#endif
 vWp = (modelMatrix * wq).xyz; vWn = normalize(mat3(modelMatrix) * nq); }`;
const ENCIMA = `{ float ar = normalize(vWn).y; diffuseColor.rgb *= 1.0 - 0.3 * gMojado; float nv = gNevado * smoothstep(0.35,0.75,ar + ruido(vWp.xz*2.0)*0.25); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86,0.89,0.95), nv); }`;
/// Edificios y cosas del mapa.
const GRANO = n => `vec3 nPie=vec3(0.0); { float de=1.0-smoothstep(9.0,24.0,vViewPosition.z); if(de>0.0){ vec3 an=abs(normalize(vWn)); vec2 q; vec3 ex=vec3(1.0,0.0,0.0),ey=vec3(0.0,1.0,0.0); if(an.y>0.6){q=vWp.xz;ey=vec3(0.0,0.0,1.0);} else if(an.x>an.z){q=vWp.zy;ex=vec3(0.0,0.0,1.0);} else q=vWp.xy; vec2 gx=dFdx(vWp.xz),gy=dFdy(vWp.xz); if(an.y<=0.6){ gx=vec2(length(dFdx(vWp)),0.0); gy=vec2(0.0,length(dFdy(vWp))); }
 vec3 a=diffuseColor.rgb; float hi=max(a.r,max(a.g,a.b)); de*=mix(0.4,0.85,1.0-smoothstep(0.2,0.5,(hi-min(a.r,min(a.g,a.b)))/max(hi,0.01))); vec3 d=textureGrad(pieC,vec3(q*0.6,8.0),gx*0.6,gy*0.6).rgb; diffuseColor.rgb*=mix(1.0,clamp(dot(d,vec3(0.3,0.6,0.1))/pieT,0.45,1.7),de); ${n ? 'vec2 r=textureGrad(pieN,vec3(q*0.6,8.0),gx*0.6,gy*0.6).rg*2.0-1.0; nPie=(ex*r.x+ey*r.y)*de*0.8;' : ''} } }`;
export function matObjeto(tx, { recorte = false, emision = 0, nor = null, lados = true, piedra = null } = {}) {
  const m = Base({ map: tx, side: lados ? T.DoubleSide : T.FrontSide, alphaTest: recorte ? .4 : 0 }), pn = !!(piedra?.n && cal.normal); if (nor && cal.normal) m.normalMap = nor;
  return parchea(m, 'obj' + (emision > 0) + cal.normal + recorte + !!piedra + pn, { uni: { emi: { value: emision }, ...(piedra ? { pieC: { value: piedra.c }, pieN: { value: piedra.n }, pieT: { value: piedra.t } } : {}) }, vp: NMV, v: MUNDO, fp: NMF + 'uniform float emi;' + (piedra ? 'precision highp sampler2DArray;uniform sampler2DArray pieC;' + (pn ? 'uniform sampler2DArray pieN;' : '') + 'uniform float pieT;' : '') + ESTORBA, f: { '#include <alphatest_fragment>': '#include <alphatest_fragment>\n' + 'if(estorba(vWp)) discard;\n' + (piedra ? GRANO(pn) : '') + ENCIMA, ...(pn ? { '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix*vec4(nPie,0.0)).xyz);' } : {}), '#include <emissivemap_fragment>': emision > 0 ? 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0,0.72,0.42) * emi * gNoche * (0.04 + smoothstep(0.22, 0.6, max(diffuseColor.r, diffuseColor.g)));' : '' } });
}
/// Personajes, monstruos y armas: brillo del refino, destello al recibir un golpe, tinte y desvanecido.
export function matPersona(tx, { recorte = false, brillo = false, lote = null } = {}) {
  const u = { uBrillo: { value: 0 }, uColB: { value: new T.Color(.6, .8, 1) }, uGolpe: { value: 0 }, uTono: { value: new T.Color(1, 1, 1) }, uDis: { value: 0 }, uTapa: { value: 0 }, uMagma: { value: 0 } }; const m = Base({ map: tx, side: T.DoubleSide, alphaTest: recorte ? .4 : 0 }); m.u = u; m.recorte = recorte; m.brillo = brillo; if (cal.normal) m.roughness = .72; if (lote) u.tHu = lote;
  return parchea(m, 'pers' + brillo + recorte + cal.normal + !!lote, { uni: u, vp: NMV + (lote ? PIEL.vp : ''), v: (lote ? PIEL.pos : '') + MUNDO, vf: lote ? { '#include <beginnormal_vertex>': PIEL.nor } : {}, fp: NMF + 'float rugo=0.85;' + (lote ? 'varying vec3 vE;\n#define uGolpe vE.x\n#define uDis vE.y\n#define uTapa vE.z\n#define uMagma 0.0\nuniform float uBrillo;uniform vec3 uColB,uTono;' : 'uniform float uBrillo,uGolpe,uDis,uTapa,uMagma;uniform vec3 uColB,uTono;'),
    f: { '#include <map_fragment>': `if(uTapa>0.0){float q=length(vViewPosition);vec2 e=vViewPosition.xy/max(0.01,vViewPosition.z);float v=max(smoothstep(uTapa*0.8,uTapa,q),smoothstep(0.28,0.58,length(e))*smoothstep(1.5,4.0,q));if(v<1.0&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))>=v)discard;}
#include <map_fragment>
float alfaB = ${brillo ? 'texture2D(map,vMapUv).a' : '0.0'}; diffuseColor.rgb *= uTono; ${recorte ? '' : 'diffuseColor.a = 1.0;'} vec3 lava = vec3(0.0); if(uMagma>0.0){ float l=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)); l=pow(max(l,0.0),0.4545); float g1=1.0-abs(ruido(vMapUv*11.0)*2.0-1.0),g2=1.0-abs(ruido(vMapUv*27.0+7.0)*2.0-1.0); float ho=1.0-smoothstep(0.15,0.33,l),ve=max(pow(g1,22.0),pow(g2,26.0)*0.45)*(0.3+0.7*ho)+ho*0.07; lava=mix(vec3(1.0,0.13,0.015),vec3(1.0,0.55,0.14),smoothstep(0.35,0.95,ve))*ve*(0.72+0.28*sin(gT*1.7+vWp.y*1.3+g1*4.0))*2.6; diffuseColor.rgb=vec3(0.085,0.07,0.066)*(0.45+1.5*l*l); } float dr = 0.0; if(uDis>0.0){ dr = fbm(vWp.xz*6.0+vWp.y*5.0); if(dr<uDis*1.1) discard; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n' + (brillo ? 'roughnessFactor = mix(0.85,0.4,alfaB);' : '') + (cal.normal ? '\n#ifdef USE_NORMALMAP\nvec4 rel = texture2D(normalMap,vNormalMapUv); if(textureSize(normalMap,0).x<3) rel=vec4(0.5,0.5,0.75,1.0); roughnessFactor = rel.z;\n#endif' : ''),
      '#include <normal_fragment_maps>': '#ifdef USE_NORMALMAP\nvec3 mapN = vec3(rel.xy*2.0-1.0,0.0); mapN.xy *= normalScale; mapN.z = sqrt(max(0.05,1.0-dot(mapN.xy,mapN.xy))); normal = normalize(tbn*mapN);\n#endif',
      '#include <emissivemap_fragment>': `{ vec3 Vv = normalize(vViewPosition); float ca = 1.0 - clamp(abs(dot(normal,Vv)),0.0,1.0); vec3 em = vec3(0.0);
 if(uBrillo>0.0){ float o=0.5+0.5*sin(gT*2.2+vWp.y*5.0); em += uColB*uBrillo*mix(0.42,0.2,gNoche)*(pow(ca,2.5)*1.5+0.2*o*(${brillo ? 'alfaB+0.2' : '0.4'})); }
 em += mix(vec3(1.0,0.3,0.16),vec3(1.0,0.86,0.7),uGolpe*uGolpe)*uGolpe*(0.35+1.5*pow(ca,1.6)); if(uDis>0.0) em += vec3(1.0,0.45,0.12)*4.0*(1.0-smoothstep(0.0,0.08,dr-uDis*1.1));
 em += diffuseColor.rgb*(0.04+pow(ca,3.0)*0.22); totalEmissiveRadiance += em + lava; }` } });
}
const VIENTO = (hoja) => `
#ifdef USE_INSTANCING
 mat4 mI = modelMatrix*instanceMatrix;
#else
 mat4 mI = modelMatrix;
#endif
 vec3 io = mI[3].xyz; float esc = length(mI[0].xyz); float fase = io.x*0.37+io.z*0.73; vec3 wq = (mI*vec4(transformed,1.0)).xyz; float hh = clamp((wq.y-io.y)/altura,0.0,1.5); vec3 w0 = wq;
 wq += soplo(io, hh*hh*0.55*min(altura/10.0,1.8), fase, gT); vTono = azar(floor(io.xz*1.7))*0.5+azar(floor(wq.xz*0.8))*0.5;
 ${hoja ? `{ float g = sin(gT*(2.0+vTono)+fase+wq.x+wq.z)*0.09*(0.4+gViento.z); vec2 c = extra.xy*esc; c = mat2(cos(g),sin(g),-sin(g),cos(g))*c; vec3 dir = normalize(uOjo - wq); vec3 der = normalize(cross(vec3(0.0,1.0,0.0),dir)+vec3(0.001,0.0,0.0)); vec3 arr = cross(dir,der); wq += der*c.x+arr*c.y; }` : ''}
 vWp = wq; transformed += transpose(mat3(mI))*(wq-w0)/(esc*esc);`;
export const ojo = { value: new T.Vector3() };
export function matArbol(tx, hoja, altura) {
  const u = { altura: { value: altura }, uOjo: ojo }, vp = `uniform float altura;uniform vec3 uOjo;varying float vTono;varying vec3 vWp;varying vec3 vWn;` + (hoja ? 'attribute vec4 extra;varying float vBajo,vSom;' : ''); const m = new T.MeshLambertMaterial({ map: tx, side: T.DoubleSide, alphaTest: hoja ? .35 : .4 });
  const nor = hoja ? `vec3 objectNormal; { mat4 im2 = modelMatrix;
#ifdef USE_INSTANCING
 im2 = modelMatrix*instanceMatrix;
#endif
 vec3 cw = (im2*vec4(position,1.0)).xyz - (im2[3].xyz + vec3(0.0,altura*0.55,0.0)); objectNormal = normalize(transpose(mat3(im2))*normalize(normalize(cw)+vec3(0.0,0.5,0.0))); }` : '#include <beginnormal_vertex>';
  parchea(m, 'arb' + hoja, { uni: u, vp, v: VIENTO(hoja) + '\n vWn = normalize(mat3(mI)*objectNormal);' + (hoja ? ' { vec3 cp = (w0-io)/(altura*esc); vSom = altura<1.4 ? 1.0 : mix(0.42,1.0,smoothstep(0.08,0.46,length(cp-vec3(0.0,0.55,0.0))))*mix(0.62,1.06,smoothstep(0.35,0.95,cp.y)); } vBajo = altura<1.4?clamp((vWp.y-mI[3].y)/(altura*0.75*length(mI[0].xyz)),0.0,1.0):1.0;' : ''), vf: { '#include <beginnormal_vertex>': nor }, fp: 'varying float vTono;varying vec3 vWp;varying vec3 vWn;' + (hoja ? 'varying float vBajo,vSom;' : '') + ESTORBA, f: { ...(hoja ? { '#include <normal_fragment_begin>': 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' } : {}), '#include <alphatest_fragment>': '#include <alphatest_fragment>\nif(estorba(vWp)) discard;\n' + (hoja ? 'diffuseColor.rgb = mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(0.3,0.55,0.15)))*vec3(0.86,1.05,0.82),clamp((diffuseColor.b-diffuseColor.r)*6.0,0.0,0.85)); diffuseColor.rgb = pow(diffuseColor.rgb,vec3(0.92))*mix(vec3(0.82,0.95,0.75),vec3(1.15,1.08,0.82),vTono)*vSom; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1))),diffuseColor.rgb,0.88); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)))*vec3(0.75,0.9,1.1), gNoche*0.55);' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)))*vec3(1.12,0.98,0.82), clamp((diffuseColor.b-diffuseColor.r)*9.0+0.25,0.0,0.9)*(1.0-gNevado));') + ENCIMA + (hoja ? 'diffuseColor.rgb *= mix(0.42,1.0,vBajo);' : ''), '#include <emissivemap_fragment>': hoja ? 'totalEmissiveRadiance += diffuseColor.rgb*vec3(0.22,0.26,0.08)*(1.0-0.9*gNoche);' : '', ...(hoja ? { '#include <lights_fragment_end>': '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ vec3 Vh=normalize(vViewPosition); float tr=pow(clamp(dot(-Vh,directionalLights[0].direction),0.0,1.0),2.5)+0.12; reflectedLight.directDiffuse += diffuseColor.rgb*directionalLights[0].color*vec3(0.62,0.72,0.2)*tr*0.32*vSom*(1.0-0.9*gNoche); }\n#endif' } : {}) } });
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tx, alphaTest: .4, side: T.DoubleSide }); parchea(d, 'arbS' + hoja, { uni: u, vp: vp.replace('varying vec3 vWn;', ''), v: VIENTO(hoja) }); m.sombra = d; return m;
}
export function matPlanta(tx, nor, planta, alcance, viveza) {
  const m = Base({ map: tx, side: planta ? T.DoubleSide : T.FrontSide, alphaTest: planta ? .4 : 0 }); if (nor && cal.normal) m.normalMap = nor;
  return parchea(m, 'pla' + planta + cal.normal, { uni: { alcance: { value: alcance }, uOjo: ojo, viveza: { value: viveza } }, vp: 'uniform float alcance;uniform vec3 uOjo;varying float vT;varying float vH;varying vec3 vWp;varying vec3 vWn;', v: `
 mat4 mI = modelMatrix*instanceMatrix; vec3 io = mI[3].xyz; vT = azar(io.xz); float es2 = dot(mI[0].xyz,mI[0].xyz); vec3 w0 = (mI*vec4(transformed,1.0)).xyz, wq = w0; float s = 1.0-smoothstep(alcance*0.78,alcance,distance(io.xz,uOjo.xz)+vT*alcance*0.2);${planta ? ' { vec3 q = cameraPosition-io; s *= smoothstep(0.8,2.6,length(vec3(q.x,max(0.0,q.y-1.6),q.z))); }' : ''} wq = mix(io-vec3(0.0,0.05,0.0),wq,s); vH = clamp(wq.y-io.y,0.0,2.0);
 ${planta ? 'wq += soplo(io,vH*0.16,vT*6.0,gT); { vec2 a = io.xz-gJugador.xz; float l = length(a); wq.xz += a/max(l,0.05)*min(vH,0.8)*0.4*(1.0-smoothstep(0.3,1.2,l))*step(abs(io.y-gJugador.y),1.5); }' : ''} vWp = wq; vWn = normalize(mat3(mI)*objectNormal); transformed += transpose(mat3(mI))*(wq-w0)/es2;`,
    fp: 'uniform vec3 viveza;varying float vT;varying float vH;varying vec3 vWp;varying vec3 vWn;', f: { '#include <alphatest_fragment>': '#include <alphatest_fragment>\n diffuseColor.rgb *= viveza*' + (planta ? 'mix(vec3(0.85,0.95,0.8),vec3(1.15,1.08,0.92),vT)' : 'mix(0.85,1.12,vT)') + '*mix(0.6,1.0,clamp(vH*2.5,0.0,1.0));\n' + ENCIMA, '#include <emissivemap_fragment>': planta ? 'totalEmissiveRadiance += diffuseColor.rgb*vec3(0.25,0.28,0.1)*(1.0-0.9*gNoche);' : '' } });
}
