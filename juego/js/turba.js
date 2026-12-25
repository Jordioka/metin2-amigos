// Enemigos en grupo: todos los del mismo cuerpo y textura salen en una sola orden de dibujo, cada uno con su postura.
import * as T from '../lib/three.module.js'; import { matPersona, parchea } from './sombras.js?v=14ed5b5bb5'; import { ahora, fallo } from './util.js?v=14ed5b5bb5';
const bancos = new Map(), lotes = new Map(); let esc = null, cuadro = 0, grado = 0;
/// Posturas de todos los que comparten esqueleto: una fila de la textura por enemigo.
class Banco {
  constructor(n) { this.n = n; this.cap = 0; this.libres = []; this.u = { value: null }; this.crece(16); }
  crece(c) { const a = new Float32Array(this.n * 12 * c); if (this.a) a.set(this.a); for (let i = c - 1; i >= this.cap; i--) this.libres.push(i); this.a = a; this.cap = c; this.u.value?.dispose(); const t = this.u.value = new T.DataTexture(a, this.n * 3, c, T.RGBAFormat, T.FloatType); t.needsUpdate = true; }
  alta() { if (!this.libres.length) this.crece(this.cap * 2); return this.libres.pop(); }
}
const HU = 'int fi=int(iF+0.5);ivec4 hi=ivec4(skinIndex+0.5)*3;vec4 hA=vec4(0.0),hB=vec4(0.0),hC=vec4(0.0);for(int k=0;k<4;k++){float p=skinWeight[k];if(p>0.0){hA+=texelFetch(tHu,ivec2(hi[k],fi),0)*p;hB+=texelFetch(tHu,ivec2(hi[k]+1,fi),0)*p;hC+=texelFetch(tHu,ivec2(hi[k]+2,fi),0)*p;}}';
export const PIEL = { vp: 'uniform highp sampler2D tHu;attribute vec4 skinIndex,skinWeight;attribute float iF;attribute vec3 iE;varying vec3 vE;', nor: '#include <beginnormal_vertex>\n' + HU + 'objectNormal=vec3(dot(hA.xyz,objectNormal),dot(hB.xyz,objectNormal),dot(hC.xyz,objectNormal));vE=iE;', pos: '{vec4 q=vec4(transformed,1.0);transformed=vec3(dot(hA,q),dot(hB,q),dot(hC,q));}' };
/// Version ligera de un cuerpo para los que no estan en primera fila: los mismos vertices, juntando los que caen en la misma casilla.
const ligeras = [new WeakMap(), new WeakMap()]; function ligera(g, lejos = 0) {
  const L = ligeras[lejos]; let r = L.get(g); if (r !== undefined) return r; r = null; const ix = g.index, p = g.attributes.position, h = g.attributes.skinIndex, w = g.attributes.skinWeight, u = g.attributes.uv; if (ix && p && ix.count > (lejos ? 900 : 1500)) {
    const b = g.boundingBox, t = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); for (const q of lejos ? [14, 10] : [26, 18]) {
      const e = t / q, M = new Map(), de = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { let k = 0; if (h) { let mx = -1; for (let j = 0; j < 4; j++) { const v = w.array[i * 4 + j]; if (v > mx) { mx = v; k = h.array[i * 4 + j]; } } } const c = ((p.getX(i) - b.min.x) / e | 0) + ((p.getY(i) - b.min.y) / e | 0) * 64 + ((p.getZ(i) - b.min.z) / e | 0) * 4096 + k * 262144 + (u ? ((u.getX(i) * 5 & 7) + (u.getY(i) * 5 & 7) * 8) * 67108864 : 0); const x = M.get(c); if (x === undefined) { M.set(c, i); de[i] = i; } else de[i] = x; }
      const o = []; for (let i = 0; i < ix.count; i += 3) { const x = de[ix.getX(i)], y = de[ix.getX(i + 1)], z = de[ix.getX(i + 2)]; if (x !== y && y !== z && x !== z) o.push(x, y, z); } if (o.length < ix.count * .72 && o.length > 90) r = new T.BufferAttribute(p.count < 65536 ? new Uint16Array(o) : new Uint32Array(o), 1); if (lejos ? o.length < 1100 : o.length < ix.count * .4 || o.length < 2400) break;
    }
  } if (!r && lejos) r = ligera(g); L.set(g, r); return r;
}
class Lote {
  constructor(p, banco, li) {
    const m = p.material, g = this.g = new T.BufferGeometry(), o = p.geometry; for (const k in o.attributes) g.setAttribute(k, o.attributes[k]); g.setIndex(li || o.index); g.boundingSphere = o.boundingSphere; this.mat = matPersona(m.map, { recorte: m.recorte, brillo: m.brillo, lote: banco?.u }); this.piel = !!banco; if (m.normalMap) this.mat.normalMap = m.normalMap;
    const d = banco && new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide, ...(m.recorte ? { map: m.map, alphaTest: .4 } : {}) }); if (d) parchea(d, 'turbaS' + m.recorte, { uni: { tHu: banco.u }, vp: PIEL.vp.replace('attribute vec3 iE;varying vec3 vE;', ''), v: HU + PIEL.pos });
    const me = this.me = new T.InstancedMesh(g, this.mat, 1); if (d) me.customDepthMaterial = d; me.castShadow = true; me.receiveShadow = !!banco; me.frustumCulled = false; me.matrixAutoUpdate = false; this.cap = 0; this.n = 0; this.pide(16); esc.add(me);
  }
  pide(c) { const N = (t, k) => { const a = new Float32Array(c * k); if (t) a.set(t.array.subarray(0, this.n * k)); const b = new T.InstancedBufferAttribute(a, k); b.setUsage(T.DynamicDrawUsage); return b; }; this.cap = c; const me = this.me; me.instanceMatrix = N(this.cap0 && me.instanceMatrix, 16); this.cap0 = true; if (!this.piel) return; this.g.setAttribute('iF', this.f = N(this.f, 1)); this.g.setAttribute('iE', this.e = N(this.e, 3)); }
  mete(m, f, a, tapa) { if (this.n >= this.cap) this.pide(this.cap * 2); const i = this.n++; m.toArray(this.me.instanceMatrix.array, i * 16); this.u = cuadro; if (!this.piel) return; this.f.array[i] = f; const e = this.e.array; e[i * 3] = a.golpe; e[i * 3 + 1] = a.dis; e[i * 3 + 2] = tapa; }
  fin() { const me = this.me; me.count = this.n; me.castShadow = grado < 2; me.visible = this.n > 0; if (this.n) for (const [b, k] of [[me.instanceMatrix, 16], [this.f, 1], [this.e, 3]]) { if (!b) continue; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * k); b.needsUpdate = true; } this.n = 0; }
  quita() { const g = this.g; for (const k of Object.keys(g.attributes)) if (k !== 'iF' && k !== 'iE') g.deleteAttribute(k); g.setIndex(null); g.dispose(); this.me.removeFromParent(); this.me.dispose(); this.mat.dispose(); this.me.customDepthMaterial?.dispose(); }
}
const vale = a => { const C = a.C; if (!a.listo || a.esPj || a.cab || !C.esq || C.armas.length || !C.piezas.length || !C.g.visible || a.bur) return false; for (const p of C.piezas) if (!p.piel || p.material.transparent || p.material.u.uBrillo.value > 0 || p.material.u.uMagma?.value > 0) return false; return true; };
export function entra(C) { for (const l of C.pieles) { let b = bancos.get(l.hs0); if (!b) bancos.set(l.hs0, b = new Banco(l.n)); l.banco = b; l.fila = b.alta(); l.vuelca(); } for (const p of C.piezas) { p.removeFromParent(); const m = p.material, k = p.geometry.uuid + m.map.uuid + (m.normalMap?.uuid || '') + m.recorte + m.brillo; p.lote = k; } C.enTurba = true; }
export function sale(C) { if (!C.enTurba) return; C.enTurba = false; for (const l of C.pieles) if (l.banco) { l.banco.libres.push(l.fila); l.banco = null; l.fila = -1; } }
/// Cada cuadro: reparte los enemigos visibles entre los lotes.
const mP = new T.Matrix4(); export function junta(escena, ls, suelo, pinta, obj, dedo) {
  esc = escena; cuadro++; grado = pinta.grado; /* los de primera fila, con todo el detalle; el resto, con el cuerpo ligero */ let finos = dedo ? [16, 10, 6, 3][grado] : [1e9, 40, 20, 8][grado]; for (const l of ls) for (const a of l) {
    const C = a.C; if (!C) continue; try { if (!vale(a)) { if (C.enTurba) { sale(C); for (const p of C.pieles) p.vuelca(); for (const p of C.piezas) C.g.add(p); if (!a.fuera) esc.add(a.g); } continue; } if (!C.enTurba) { entra(C); /* ya no tiene nada propio que dibujar: fuera del arbol de la escena, que se recorre entero cada vez */ a.g.removeFromParent(); }
    if (!a.g.visible || !a.vis && a.dist > 16) continue; const fino = a.vid === obj || a.alto > 4 || a.dist < 14 && finos-- > 0; for (const p of C.piezas) { const lj = a.alto < 4 && a.dist > (dedo ? 17 : 34) ? 1 : 0, li = fino ? null : ligera(p.geometry, lj), k = li ? p.lote + 'l' + lj : p.lote; let o = lotes.get(k); if (!o) lotes.set(k, o = new Lote(p, p.piel.banco, li)); o.mete(C.g.matrixWorld, p.piel.fila, a, p.material.u.uTapa.value); } } catch (x) { fallo('grupo ' + a.raza, x); }
  }
  for (const s of suelo) { if (!s.c || !s.g.visible) continue; s.g.updateMatrix(); s.c.updateMatrix(); mP.multiplyMatrices(s.g.matrix, s.c.matrix); for (const p of s.pz) { const k = 's' + p.geometry.uuid + p.material.map.uuid; let o = lotes.get(k); if (!o) lotes.set(k, o = new Lote(p, null)); o.mete(mP); } }
  /* las posturas suben antes de empezar a dibujar: hacerlo a medias obliga al movil a partir el dibujo en trozos */ for (const b of bancos.values()) if (b.v !== b.u.value.version) { pinta.r.initTexture(b.u.value); b.v = b.u.value.version; }
  for (const [k, o] of lotes) { o.fin(); if (cuadro - (o.u || 0) > 600) { o.quita(); lotes.delete(k); } }
}
/// Deja preparados, mientras se ve la pantalla de carga, los programas que si no se harian en mitad de una pelea.
let hecho = false; export function calienta(escena, pos, mallas) {
  if (hecho) return; hecho = true; const G = new T.Group(); G.position.copy(pos); G.scale.setScalar(1e-4); const tx = new T.DataTexture(new Uint8Array([120, 116, 110, 255]), 1, 1); tx.needsUpdate = true; const g = new T.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(a, k)); A('position', new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3); A('normal', new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3); A('uv', new Float32Array(6), 2); A('skinIndex', new Uint8Array(12), 4); A('skinWeight', new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4); g.setIndex([0, 1, 2]);
  const pon = x => { x.frustumCulled = false; G.add(x); }; for (const m of mallas) pon(new T.Mesh(g, m)); const b = new Banco(1), a0 = esc; esc = G; const m4 = new T.Matrix4();
  for (const [recorte, brillo] of [[false, false], [true, false], [false, true]]) { const m = matPersona(tx, { recorte, brillo }), p = new T.Mesh(g, m); p.castShadow = true; pon(p); const l = new Lote({ material: m, geometry: g }, b); l.mete(m4, 0, { golpe: 0, dis: 0 }, 0); l.fin(); const q = new Lote({ material: m, geometry: g }, null); q.mete(m4); q.fin(); } esc = a0; escena.add(G); setTimeout(() => G.removeFromParent(), 6000); calienta.g = G;
}
