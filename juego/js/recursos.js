// Mallas, texturas y animaciones en el formato ligero que saca juego/src/Web/Vuelca.cs.
import * as T from '../lib/three.module.js';
import { trae, una, cla, terco } from './util.js?v=d49f8c604d';
import { cal } from './ajustes.js?v=d49f8c604d';

// ---------- texturas ----------
const vacia = new OffscreenCanvas(1, 1); { const c = vacia.getContext("2d"); c.fillStyle = "#78746e"; c.fillRect(0, 0, 1, 1); }
const texs = new Map(); export let aniso = 4; export const ponAniso = n => aniso = n;
export async function imagen(u, tope = 0) {
  const b = await trae(u, 'blob'); if (!b) return null; const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let i = await createImageBitmap(b, o);
  if (tope && Math.max(i.width, i.height) > tope) { const k = tope / Math.max(i.width, i.height), w = Math.max(1, Math.round(i.width * k)), h = Math.max(1, Math.round(i.height * k)); i.close(); i = await createImageBitmap(b, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); } return i;
}
export function tex(u, { color = true, tope, repite = true } = {}) {
  const k = u + (color ? '' : '|n'); let t = texs.get(k); if (t) { t.usos++; return t; } t = new T.Texture(); t.image = vacia; t.needsUpdate = true; t.usos = 1; t.flipY = false; t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repite ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.listo = false; texs.set(k, t);
  t.promesa = terco(() => imagen(u + '.webp', tope ?? cal.tex), () => !t.muerta).then(i => { if (!i || t.muerta) return; t.dispose(); t.image = i; t.listo = true; t.needsUpdate = true; for (const f of t.avisa || []) f(); t.avisa = null; }).catch(() => { }); return t;
}
export const cuandoTex = (t, f) => { if (t.listo) f(); else (t.avisa ||= []).push(f); };
export function sueltaTex(t) { if (!t || t.usos === undefined || --t.usos > 0) return; for (const [k, x] of texs) if (x === t) { texs.delete(k); break; } t.muerta = true; if (t.image?.close) { const i = t.image; t.dispose(); i.close(); } else t.dispose(); }

// ---------- mallas ----------
/// Devuelve { caja, sup: [{ geo, mat }], x } con las posiciones ya en metros.
export const malla = u => una('m|' + u, async () => { const b = await trae(u + '.m'); return b ? abre(b) : null; });
function abre(b) {
  const l = new DataView(b).getInt32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), ini = 4 + l, [x0, y0, z0, x1, y1, z1] = h.c, ex = Math.max(x1 - x0, 1e-5) / 65535, ey = Math.max(y1 - y0, 1e-5) / 65535, ez = Math.max(z1 - z0, 1e-5) / 65535; const caja = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)), esf = caja.getBoundingSphere(new T.Sphere()), sup = [];
  for (const s of h.s) {
    let p = ini + s.o; const n = s.n, g = new T.BufferGeometry(), q = new Uint16Array(b, p, n * 3), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { pos[i] = x0 + q[i] * ex; pos[i + 1] = y0 + q[i + 1] * ey; pos[i + 2] = z0 + q[i + 2] * ez; } g.setAttribute('position', new T.BufferAttribute(pos, 3)); p += n * 6; p = p - ini + 3 & ~3; p += ini;
    if (s.N) { const a = new Int8Array(b, p, n * 3), o = new Int8Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; } const at = new T.BufferAttribute(o, 4, true); g.setAttribute('normal', at); p += n * 3; p = (p - ini + 3 & ~3) + ini; }
    if (s.U) { const a = new Uint16Array(b, p, n * 2), o = new Float32Array(n * 2), [ux, uy, sx, sy] = s.U; for (let i = 0; i < n * 2; i += 2) { o[i] = ux + a[i] / 65535 * sx; o[i + 1] = uy + a[i + 1] / 65535 * sy; } g.setAttribute('uv', new T.BufferAttribute(o, 2)); p += n * 4; }
    if (s.B) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(b.slice(p, p + n * 4)), 4)); p += n * 4; g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(b.slice(p, p + n * 4)), 4, true)); p += n * 4; }
    if (s.C) { g.setAttribute('extra', new T.BufferAttribute(new Float32Array(b.slice(p, p + n * 16)), 4)); p += n * 16; }
    g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(b.slice(p, p + s.i * 2)) : new Uint32Array(b.slice(p, p + s.i * 4)), 1)); g.boundingBox = caja; g.boundingSphere = esf; sup.push({ geo: g, mat: s.m });
  }
  return { caja, esf, sup, x: h.x };
}

// ---------- animaciones ----------
export const anim = u => una('a|' + u, async () => {
  const b = await trae('a/' + u + '.a'); if (!b) return null; const d = new DataView(b); let p = 8; const dur = d.getFloat32(0, true), n = d.getInt32(4, true), h = new Map();
  for (let i = 0; i < n; i++) {
    const ln = d.getUint8(p++); const nom = new TextDecoder().decode(new Uint8Array(b, p, ln)); p += ln; const np = d.getUint16(p, true), nr = d.getUint16(p + 2, true), ne = d.getInt16(p + 4, true); p += 6; const t = { p: null, r: null, e: null, np, nr, ne: ne < 0 ? 0 : ne, uno: ne < 0 };
    const q3 = k => { const o = new Float32Array(k * 3); if (k === 1) { for (let z = 0; z < 3; z++) o[z] = d.getFloat32(p + z * 4, true); p += 12; return o; } for (let z = 0; z < 3; z++) { const lo = d.getFloat32(p, true), e = d.getFloat32(p + 4, true); p += 8; for (let j = 0; j < k; j++, p += 2) o[j * 3 + z] = lo + d.getUint16(p, true) / 65535 * e; } return o; };
    if (np) t.p = q3(np); if (nr) { t.r = new Float32Array(nr * 4); for (let j = 0; j < nr * 4; j++, p += 2) t.r[j] = d.getInt16(p, true) / 32767; } if (ne > 0) t.e = q3(ne); h.set(nom, t);
  }
  return { dur, h };
});

/// Esqueleto ligero: guarda la postura local de cada hueso, la mezcla con la anterior y saca las matrices para la GPU.
export class Esqueleto {
  constructor(hs) {
    this.n = hs.length; this.nom = new Map(); this.padre = new Int16Array(this.n); this.rep = new Float32Array(this.n * 10); this.loc = new Float32Array(this.n * 10); this.ant = new Float32Array(this.n * 10); this.mun = new Float32Array(this.n * 12); this.partes = []; this.pistas = new Map();
    hs.forEach((h, i) => { if (!this.nom.has(h[0])) this.nom.set(h[0], i); this.padre[i] = h[1]; for (let k = 0; k < 10; k++) this.rep[i * 10 + k] = h[2 + k]; }); this.loc.set(this.rep); this.ant.set(this.rep); this.mundo();
  }
  /// Pistas de una animacion en el orden de estos huesos (sin distinguir mayusculas).
  mapa(a) { let m = this.pistas.get(a); if (!m) { m = new Array(this.n).fill(null); if (!a.hl) { a.hl = new Map(); for (const [n, x] of a.h) if (!a.hl.has(n.toLowerCase())) a.hl.set(n.toLowerCase(), x); } for (const [n, i] of this.nom) m[i] = a.h.get(n) || a.hl.get(n.toLowerCase()) || null; this.pistas.set(a, m); } return m; }
  /// Escribe en 'loc' la postura de 'a' en el instante t. 'solo' limita a un grupo de huesos.
  pon(a, t, solo = null, peso = 1) {
    const m = this.mapa(a), L = this.loc, R = this.rep, f = a.dur > 0 ? cla(t / a.dur, 0, 1) : 0;
    for (let i = 0; i < this.n; i++) {
      if (solo && !solo[i]) continue; const o = i * 10, s = m[i]; let px, py, pz, qx, qy, qz, qw, ex, ey, ez; if (!s) { if (solo && peso < 1) continue; px = R[o]; py = R[o + 1]; pz = R[o + 2]; qx = R[o + 3]; qy = R[o + 4]; qz = R[o + 5]; qw = R[o + 6]; ex = R[o + 7]; ey = R[o + 8]; ez = R[o + 9]; }
      else {
        if (s.p) { const p = s.p; if (s.np === 1) { px = p[0]; py = p[1]; pz = p[2]; } else { const x = f * (s.np - 1), k = Math.min(x | 0, s.np - 2), u = x - k, j = k * 3; px = p[j] + (p[j + 3] - p[j]) * u; py = p[j + 1] + (p[j + 4] - p[j + 1]) * u; pz = p[j + 2] + (p[j + 5] - p[j + 2]) * u; } } else { px = R[o]; py = R[o + 1]; pz = R[o + 2]; }
        if (s.r) { const p = s.r; if (s.nr === 1) { qx = p[0]; qy = p[1]; qz = p[2]; qw = p[3]; } else { const x = f * (s.nr - 1), k = Math.min(x | 0, s.nr - 2), u = x - k, j = k * 4; qx = p[j] + (p[j + 4] - p[j]) * u; qy = p[j + 1] + (p[j + 5] - p[j + 1]) * u; qz = p[j + 2] + (p[j + 6] - p[j + 2]) * u; qw = p[j + 3] + (p[j + 7] - p[j + 3]) * u; } } else { qx = R[o + 3]; qy = R[o + 4]; qz = R[o + 5]; qw = R[o + 6]; }
        if (s.e) { const p = s.e; if (s.ne === 1) { ex = p[0]; ey = p[1]; ez = p[2]; } else { const x = f * (s.ne - 1), k = Math.min(x | 0, s.ne - 2), u = x - k, j = k * 3; ex = p[j] + (p[j + 3] - p[j]) * u; ey = p[j + 1] + (p[j + 4] - p[j + 1]) * u; ez = p[j + 2] + (p[j + 5] - p[j + 2]) * u; } } else if (s.uno) ex = ey = ez = 1; else { ex = R[o + 7]; ey = R[o + 8]; ez = R[o + 9]; }
      }
      if (peso < 1) { const k = peso; px = L[o] + (px - L[o]) * k; py = L[o + 1] + (py - L[o + 1]) * k; pz = L[o + 2] + (pz - L[o + 2]) * k; const sg = L[o + 3] * qx + L[o + 4] * qy + L[o + 5] * qz + L[o + 6] * qw < 0 ? -1 : 1; qx = L[o + 3] + (qx * sg - L[o + 3]) * k; qy = L[o + 4] + (qy * sg - L[o + 4]) * k; qz = L[o + 5] + (qz * sg - L[o + 5]) * k; qw = L[o + 6] + (qw * sg - L[o + 6]) * k; ex = L[o + 7] + (ex - L[o + 7]) * k; ey = L[o + 8] + (ey - L[o + 8]) * k; ez = L[o + 9] + (ez - L[o + 9]) * k; }
      const l = 1 / (Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw) || 1); L[o] = px; L[o + 1] = py; L[o + 2] = pz; L[o + 3] = qx * l; L[o + 4] = qy * l; L[o + 5] = qz * l; L[o + 6] = qw * l; L[o + 7] = ex; L[o + 8] = ey; L[o + 9] = ez;
    }
  }
  recuerda() { this.ant.set(this.loc); }
  /// Mezcla la postura puesta con la que se recordo (k = 1: solo la nueva).
  mezcla(k) { const L = this.loc, A = this.ant; for (let o = 0; o < L.length; o += 10) { const sg = L[o + 3] * A[o + 3] + L[o + 4] * A[o + 4] + L[o + 5] * A[o + 5] + L[o + 6] * A[o + 6] < 0 ? -1 : 1; for (let z = 0; z < 10; z++) { const a = A[o + z]; L[o + z] = a + (L[o + z] * (z > 2 && z < 7 ? sg : 1) - a) * k; } const l = 1 / (Math.hypot(L[o + 3], L[o + 4], L[o + 5], L[o + 6]) || 1); L[o + 3] *= l; L[o + 4] *= l; L[o + 5] *= l; L[o + 6] *= l; } }
  mundo() {
    const L = this.loc, M = this.mun;
    for (let i = 0; i < this.n; i++) {
      const o = i * 10, m = i * 12, x = L[o + 3], y = L[o + 4], z = L[o + 5], w = L[o + 6], a = L[o + 7], b = L[o + 8], c = L[o + 9]; const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2; const l0 = (1 - yy - zz) * a, l1 = (xy + wz) * a, l2 = (xz - wy) * a, l3 = (xy - wz) * b, l4 = (1 - xx - zz) * b, l5 = (yz + wx) * b, l6 = (xz + wy) * c, l7 = (yz - wx) * c, l8 = (1 - xx - yy) * c, l9 = L[o], la = L[o + 1], lb = L[o + 2]; const p = this.padre[i] * 12;
      if (p < 0) { M[m] = l0; M[m + 1] = l1; M[m + 2] = l2; M[m + 3] = l3; M[m + 4] = l4; M[m + 5] = l5; M[m + 6] = l6; M[m + 7] = l7; M[m + 8] = l8; M[m + 9] = l9; M[m + 10] = la; M[m + 11] = lb; continue; }
      const p0 = M[p], p1 = M[p + 1], p2 = M[p + 2], p3 = M[p + 3], p4 = M[p + 4], p5 = M[p + 5], p6 = M[p + 6], p7 = M[p + 7], p8 = M[p + 8]; M[m] = p0 * l0 + p3 * l1 + p6 * l2; M[m + 1] = p1 * l0 + p4 * l1 + p7 * l2; M[m + 2] = p2 * l0 + p5 * l1 + p8 * l2; M[m + 3] = p0 * l3 + p3 * l4 + p6 * l5; M[m + 4] = p1 * l3 + p4 * l4 + p7 * l5; M[m + 5] = p2 * l3 + p5 * l4 + p8 * l5; M[m + 6] = p0 * l6 + p3 * l7 + p6 * l8; M[m + 7] = p1 * l6 + p4 * l7 + p7 * l8; M[m + 8] = p2 * l6 + p5 * l7 + p8 * l8; M[m + 9] = p0 * l9 + p3 * la + p6 * lb + M[p + 9]; M[m + 10] = p1 * l9 + p4 * la + p7 * lb + M[p + 10]; M[m + 11] = p2 * l9 + p5 * la + p8 * lb + M[p + 11];
    }
  }
  matriz(i, out) { const m = i * 12, M = this.mun, e = out.elements; e[0] = M[m]; e[1] = M[m + 1]; e[2] = M[m + 2]; e[3] = 0; e[4] = M[m + 3]; e[5] = M[m + 4]; e[6] = M[m + 5]; e[7] = 0; e[8] = M[m + 6]; e[9] = M[m + 7]; e[10] = M[m + 8]; e[11] = 0; e[12] = M[m + 9]; e[13] = M[m + 10]; e[14] = M[m + 11]; e[15] = 1; return out; }
}
/// Pieza con piel (cuerpo, pelo, casco) colgada de un esqueleto; hace de "skeleton" para three.
export class Piel {
  constructor(hs, esq) {
    this.esq = esq; this.n = hs.length; const lado = Math.max(4, Math.ceil(Math.sqrt(this.n * 4) / 4) * 4); this.boneMatrices = new Float32Array(lado * lado * 4); this.boneTexture = new T.DataTexture(this.boneMatrices, lado, lado, T.RGBAFormat, T.FloatType); this.boneTexture.needsUpdate = true; this.bones = { length: this.n }; this.frame = -1; this.inv = new Float32Array(this.n * 12); this.de = new Int16Array(this.n); this.pro = null; this.hs0 = hs; this.fila = -1; this.banco = null;
    hs.forEach((h, i) => { this.inv.set(h[12], i * 12); this.de[i] = esq.nom.has(h[0]) ? esq.nom.get(h[0]) : -1; }); if (this.de.some(x => x < 0)) { this.pro = new Esqueleto(hs); this.hs = hs; } this.vuelca();
  }
  update() { } computeBoneTexture() { } dispose() { this.boneTexture.dispose(); }
  vuelca() {
    const A = this.esq.mun, I = this.inv, B = this.banco ? this.banco.a : this.boneMatrices, F = this.banco ? this.fila * this.n * 12 : -1; let P = null; if (this.pro) { P = this.pro; const M = P.mun; P.mundo(); for (let i = 0; i < this.n; i++) { const d = this.de[i]; if (d >= 0) for (let k = 0; k < 12; k++) M[i * 12 + k] = A[d * 12 + k]; else { const p = P.padre[i]; if (p >= 0) this.hijo(M, i, p, P.loc); } } }
    for (let i = 0; i < this.n; i++) { const M = P ? P.mun : A, a = (P ? i : this.de[i]) * 12, b = i * 12, o = i * 16; const a0 = M[a], a1 = M[a + 1], a2 = M[a + 2], a3 = M[a + 3], a4 = M[a + 4], a5 = M[a + 5], a6 = M[a + 6], a7 = M[a + 7], a8 = M[a + 8]; if (F >= 0) { const o = F + i * 12; for (let c = 0; c < 4; c++) { const x = I[b + c * 3], y = I[b + c * 3 + 1], z = I[b + c * 3 + 2]; B[o + c] = a0 * x + a3 * y + a6 * z + (c === 3 ? M[a + 9] : 0); B[o + 4 + c] = a1 * x + a4 * y + a7 * z + (c === 3 ? M[a + 10] : 0); B[o + 8 + c] = a2 * x + a5 * y + a8 * z + (c === 3 ? M[a + 11] : 0); } continue; } for (let c = 0; c < 4; c++) { const x = I[b + c * 3], y = I[b + c * 3 + 1], z = I[b + c * 3 + 2]; B[o + c * 4] = a0 * x + a3 * y + a6 * z + (c === 3 ? M[a + 9] : 0); B[o + c * 4 + 1] = a1 * x + a4 * y + a7 * z + (c === 3 ? M[a + 10] : 0); B[o + c * 4 + 2] = a2 * x + a5 * y + a8 * z + (c === 3 ? M[a + 11] : 0); B[o + c * 4 + 3] = c === 3 ? 1 : 0; } }
    (this.banco ? this.banco.u.value : this.boneTexture).needsUpdate = true;
  }
  hijo(M, i, p, L) { const o = i * 10, x = L[o + 3], y = L[o + 4], z = L[o + 5], w = L[o + 6]; const l = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), L[o], L[o + 1], L[o + 2]]; const m = i * 12, q = p * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) M[m + c * 3 + r] = M[q + r] * l[c * 3] + M[q + 3 + r] * l[c * 3 + 1] + M[q + 6 + r] * l[c * 3 + 2] + (c === 3 ? M[q + 9 + r] : 0); }
}
