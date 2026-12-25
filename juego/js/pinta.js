// El pintor: tamano de pantalla, resplandor y tono final.
import { Pan } from './pantalla.js?v=ae94f56d13';
import * as T from '../lib/three.module.js';
import { ponCalidad, cal } from './ajustes.js?v=ae94f56d13';
import { ponAniso } from './recursos.js?v=ae94f56d13';
const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
/// La misma curva de color que en PC (AgX con su saturacion y contraste): devuelve el color ya listo para la pantalla.
const TONO = `vec3 tonoM2(vec3 c,float sat){const mat3 a=mat3(0.544813,0.140411,0.088833,0.373784,0.754141,0.178860,0.081384,0.105438,0.732307),d=mat3(1.964887,-0.299313,-0.164352,-0.855983,1.326403,-0.238238,-0.108904,-0.027089,1.402590);c=a*max(c,0.0);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.0,1.0);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+0.4298*x2+0.1191*c-0.00232;c=pow(max(c,0.0),vec3(2.2));c=clamp(d*c,0.0,1.0);c=mix(c*12.92,pow(c,vec3(0.41666))*1.055-0.055,step(0.0031308,c));c=mix(vec3(0.5),c,1.14);c=mix(vec3((c.r+c.g+c.b)*0.333333),c,sat);return clamp(c,0.0,1.0);}`;
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONO + '\nvec3 CustomToneMapping( vec3 color ) { return pow(tonoM2(color*toneMappingExposure,1.25),vec3(2.2)); }');
// La luz del cielo se reflejaba en todo como un velo gris: lo que no es metal refleja poco de lado, como en PC.
T.ShaderChunk.lights_physical_fragment += '\nmaterial.specularF90 = mix(0.12,1.0,metalnessFactor); material.specularColor *= 0.6; material.specularColorBlended = mix(material.specularColor,diffuseColor.rgb,metalnessFactor);\n';
export class Pinta {
  constructor(lienzo) {
    const r = this.r = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', stencil: false }); ponCalidad(r.getContext()); ponAniso(Math.min(r.capabilities.getMaxAnisotropy(), cal.suelo > 256 ? 8 : 4)); r.shadowMap.enabled = cal.sombra > 0; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false; this.escala = 1; this.gr = 0; this.previo = 0; this.cu = { j: 0, d: 0, p: 0 };
    this.esc = new T.Scene(); this.esc.matrixWorldAutoUpdate = true; this.cam = new T.PerspectiveCamera(58, 1, .15, 2600); this.directo = !cal.brillo; r.toneMapping = this.directo ? T.CustomToneMapping : T.NoToneMapping; if (!this.directo) this.monta(); this.mide(); addEventListener('resize', () => this.mide()); addEventListener('orientationchange', () => setTimeout(() => this.mide(), 200));
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); /* sin quitar el aviso de salir, el movil se quedaba sin recargar */ this.perdido = true; setTimeout(() => location.reload(), 800); });
  }
  /// Lo medido o lo previsto por el tamano del grupo (movil), lo que sea mas.
  get grado() { return Math.max(this.gr, this.previo); }
  monta() {
    const q = this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; this.eq = new T.Scene(); this.eq.add(q); this.cq = new T.Camera(); const M = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.mUmb = M('varying vec2 vU;uniform sampler2D t;uniform vec2 px;void main(){vec3 s=vec3(0.0);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.0-1.0,float(i/2)*2.0-1.0);s+=min(texture2D(t,vU+o*px).rgb,vec3(12.0));}s*=0.25;float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s*smoothstep(1.7,4.0,l),1.0);}', { t: { value: null }, px: { value: new T.Vector2() } });
    this.mBaja = M('varying vec2 vU;uniform sampler2D t;uniform vec2 px;void main(){vec3 s=texture2D(t,vU).rgb*4.0;s+=texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+vec2(px.x,-px.y)).rgb+texture2D(t,vU+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(s/8.0,1.0);}', { t: { value: null }, px: { value: new T.Vector2() } });
    this.mSube = M('varying vec2 vU;uniform sampler2D t,b;uniform vec2 px;void main(){vec3 s=vec3(0.0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.0:1.0)*(y==0?2.0:1.0);s+=texture2D(t,vU+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(s/16.0+texture2D(b,vU).rgb,1.0);}', { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    this.mFin = M(`varying vec2 vU;uniform sampler2D t,b;uniform float ex,rojo;uniform vec3 velo;
${TONO}
uniform float sat;void main(){vec3 c=texture2D(t,vU).rgb+texture2D(b,vU).rgb*0.08;c=tonoM2(c*ex,sat);vec2 q=vU-0.5;c*=1.0-dot(q,q)*0.35;c=mix(c,vec3(0.5,0.0,0.0),rojo*dot(q,q)*1.6);gl_FragColor=vec4(c,1.0);}`, { sat: { value: 1.25 }, t: { value: null }, b: { value: null }, ex: { value: 1 }, rojo: { value: 0 }, velo: { value: new T.Color() } });
  }
  mide() {
    const w = Pan.an, h = Pan.al, d = Math.min(devicePixelRatio || 1, cal.dpr) * this.escala; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 68 : 58; this.cam.updateProjectionMatrix(); if (this.directo) return; const W = Math.round(w * d), H = Math.round(h * d); this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: cal.msaa ? 4 : 0 }); for (const x of this.rb || []) x.dispose(); this.rb = []; for (let i = 0; i < 9; i++) this.rb.push(new T.WebGLRenderTarget(Math.max(2, W >> (i < 5 ? i + 1 : 9 - i)), Math.max(2, H >> (i < 5 ? i + 1 : 9 - i)), { type: T.HalfFloatType, depthBuffer: false }));
  }
  pasa(m, a) { this.quad.material = m; this.r.setRenderTarget(a); this.r.render(this.eq, this.cq); }
  pinta(expo = 1, rojo = 0) {
    const r = this.r; { const s = r.shadowMap; s.autoUpdate = !(this.me > 24); if (!s.autoUpdate && (this.nS = (this.nS || 0) + 1) % (this.grado > 2 ? 4 : 2) === 0) s.needsUpdate = true; } r.info.reset(); if (this.directo) { r.toneMappingExposure = expo; r.render(this.esc, this.cam); return; } r.setRenderTarget(this.rt); r.render(this.esc, this.cam); const b = this.rb, px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this.mUmb.uniforms.t.value = this.rt.texture; px(this.mUmb, this.rt); this.pasa(this.mUmb, b[0]); for (let i = 1; i < 5; i++) { this.mBaja.uniforms.t.value = b[i - 1].texture; px(this.mBaja, b[i - 1]); this.pasa(this.mBaja, b[i]); } let t = b[4]; for (let i = 3; i >= 0; i--) { const d = b[8 - i]; this.mSube.uniforms.t.value = t.texture; this.mSube.uniforms.b.value = b[i].texture; px(this.mSube, t); this.pasa(this.mSube, d); t = d; } const u = this.mFin.uniforms; u.t.value = this.rt.texture; u.b.value = t.texture; u.ex.value = expo; u.sat.value = this.satu || 1.12; u.rojo.value = rojo; this.pasa(this.mFin, null); r.shadowMap.autoUpdate = au;
  }
  /// Si va justo, baja un poco la resolucion; si sobra, la recupera. Si al bajarla no va mas suelto
  /// (movil en ahorro de bateria, que limita los fotogramas), no era cosa del dibujo: la deja como estaba.
  ajusta(ms) {
    /* pesa segun lo que dura cada fotograma, para reaccionar en segundos aunque vaya a uno por segundo */ const kk = 1 - Math.exp(-ms / 500), a = performance.now(); this.me = this.me ? this.me * (1 - kk) + ms * kk : ms; this.len = ms > 30 ? (this.len || 0) + 1 : 0;
    /* grado de ahogo, de 0 a 3: sube enseguida y baja despacio (mas despacio si vuelve a subir al poco) */ const m = this.me, g = m > 85 ? 3 : m > 48 ? 2 : m > 31 ? 1 : 0; if (g > this.gr && this.len >= 4) { this.calma = a - (this.tB || -1e9) < 15000 ? Math.min(60000, (this.calma || 5000) * 2) : 5000; this.gr = g; this.tG = a; } else if (this.gr && m < 25 && a - this.tG > (this.calma || 5000)) { this.gr--; this.tG = this.tB = a; } else if (m >= 25) this.tG = Math.max(this.tG || 0, a - (this.calma || 5000) + 2500); const ahoga = this.me > 45; if (a - (this.ua || 0) < (ahoga ? 1000 : 3000)) return; this.ua = a; const e = this.escala, x = Math.min(devicePixelRatio || 1, cal.dpr), min0 = Math.min(1, Math.max(.6, (cal.min || 0) / x)), min = ahoga ? min0 * (this.gr > 2 ? .5 : .72) : min0; if (!ahoga && e < min0 - .01 && this.me < 34) { this.escala = min0; this.de = null; this.mide(); return; }
    if (this.de) { const [e0, m0] = this.de; this.de = null; if (this.me > m0 * .92) { this.escala = e0; this.quieto = a + 300000; this.mide(); return; } }
    if (this.me > 26 && e > min + .01) { if (a < (this.quieto || 0)) return; this.de = [e, this.me]; this.escala = Math.max(min, e - (ahoga ? .3 : .15)); } else if (this.me < 17.2 && e < 1 && this.sube !== e) { this.escala = Math.min(1, e + .1); this.sube = this.escala; }
    if (e !== this.escala) this.mide();
  }
}
