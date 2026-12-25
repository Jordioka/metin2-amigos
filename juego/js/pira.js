// Lo que se queda en la sala durante una prueba: la pira que crece con cada brasa y los cristales de las bendiciones.
import * as T from '../lib/three.module.js'; import { FX } from './efectos.js?v=a106ef3cf6'; import { az, cla, PI, TAU } from './util.js?v=a106ef3cf6'; import * as Z from './piezas.js?v=a106ef3cf6'; import { jiron, luz, columna, anilloAire, espiral } from './hechizos.js?v=a106ef3cf6';
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Lava = [1, .32, .05], Verde = [.35, 1, .12], Alma = [.4, .85, 1], Y = V3(0, 1, 0), giro = (e, a) => new T.Quaternion().setFromAxisAngle(e, a);
export const tonoPira = (cl, nv) => cl === 0 || nv >= 90 ? Lava : nv === 60 ? Verde : Alma;
class Fijo {
  constructor() { this.g = new T.Group(); this.t = 0; this.fin = -1; this.f = []; this.pot = 0; this.meta = .12; FX.esc.add(this.g); this.dec = { quita: () => this.fuera() }; FX.decs.push(this.dec); FX.pasos.push(dt => { if (this.ya) return false; this.t += dt; if (this.fin >= 0 && this.t > this.fin + .7) { this.fuera(); return false; } const k = this.fin >= 0 ? cla(1 - (this.t - this.fin) / .6, 0, 1) : cla(this.t / .5, 0, 1); for (const f of this.f) f(this.t, k, dt); }); }
  pon(geo, mat, p, q, e) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; m.quaternion.copy(q); if (typeof e === 'number') m.scale.setScalar(e); else m.scale.copy(e); m.position.copy(p); this.g.add(m); return m; }
  crece(f) { this.meta = cla(f, .12, 1); } cierra() { if (this.fin < 0) this.fin = this.t; }
  fuera() { if (this.ya) return; this.ya = true; this.g.removeFromParent(); for (const m of this.mios || []) m.dispose(); FX.decs = FX.decs.filter(x => x !== this.dec); }
}
/// Pira de piedra (clase 0) o corriente de energia alrededor de alguien (clase 1).
export function pira(p, cl, nv) {
  const x = new Fijo(), c = tonoPira(cl, nv); p = Z.suelo(p, 0); const sube = (m, q) => x.f.push((t, k) => m.position.set(q.x, q.y - (1 - k) * 1.6, q.z));
  if (cl === 0) {
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + az(-.1, .1), q = Z.suelo({ x: p.x + Math.cos(a) * 1.55, z: p.z + Math.sin(a) * 1.55 }, -.05); sube(x.pon(Z.pieza(i % 3 === 2 ? 'roca' + i % 2 : 'losa' + i % 2), Z.matP(4), q, giro(V3(Math.sin(a), 0, -Math.cos(a)), -az(.35, .6)).multiply(giro(Y, az(6))), az(.6, .95)), q); }
    for (let i = 0; i < 5; i++) { const q = V3(p.x + az(-.7, .7), p.y + az(-.15, .05), p.z + az(-.7, .7)); sube(x.pon(Z.pieza('roca' + i % 2), Z.matP(4), q, giro(Y, az(6)), az(.4, .65)), q); }
  }
  let tl = 0, tj = 0; x.f.push((t, k, dt) => { x.pot += (x.meta - x.pot) * Math.min(1, dt * 3); if (x.fin >= 0) return; if (t > tl) { tl = t + .6; const al = cl === 0 ? 4 + x.pot * 7 : 3 + x.pot * 5; Z.lamina(cl === 0 ? 'columna' : 'espectro', p, al * .85, al, 1.9, c, Z.Hollin, cl === 0 ? .4 : .15, 1.6); } if (t > tj) { tj = t + .5; jiron(V3(p.x, p.y + .5, p.z), c, 1, 4 + (x.pot * 7 | 0), 1.6, 1, .2, 1.8, 3.5 + x.pot * 3, .1, .2, .4); } FX.luces.push({ x: p.x, y: p.y + 2.2, z: p.z, r: c[0], g: c[1], b: c[2], f: (8 + x.pot * 20) * (.88 + .08 * Math.sin(t * 13)), a: 9 + x.pot * 14 }); });
  return x;
}
/// Una brasa que sale del enemigo caido y entra en la pira.
export function vuela(a, b, c) {
  a = V3(a.x, a.y + 1.4, a.z); b = Z.suelo(b, 1.3); const d = a.distanceTo(b), seg = cla(d / 14, .7, 1.5), arco = 2.2 + d * .16; let q = 0, tj = 0; jiron(a, c, 1, 18, .8, .5, .3, 1, 4, .16, 1, 2);
  FX.pasos.push(dt => { q += dt; let k = q / seg; if (k >= 1) { const s = V3(b.x, b.y - 1, b.z); Z.estallido(s, 4.5, c, Z.Hollin); anilloAire(s, c, 5, 1.3, .5); return false; } k = k * k * (3 - 2 * k); const p = V3().lerpVectors(a, b, k); p.y += Math.sin(k * PI) * arco; if (q > tj) { tj = q + .03; jiron(p, c, 1, 5, .6, .16, .1, -.2, .7, .55, 1, .3); } FX.luces.push({ x: p.x, y: p.y, z: p.z, r: c[0], g: c[1], b: c[2], f: 16, a: 8 }); });
}
/// La pira completa estalla y barre la sala en anillos.
export function arrasa(p, c, libre) {
  p = Z.suelo(p); columna({ pos: p }, c, 1.6, 22, 1.6); Z.estallido(p, 13, c, Z.Hollin, .1, 1.9); Z.chorro(p, 5, 15, c, Z.Hollin, .1, 2); Z.losas(p, 3.4, 11, 1.4, true, .1); Z.trozos(p, 9, 1.5, 15, .8, true, .1); for (let i = 0; i < 3; i++) anilloAire(p, c, 11 + i * 9, 2.6 - i * .5, .7 + i * .2, .1 + i * .16);
  for (let v = 0; v < 2; v++) { const n = v ? 9 : 6, r = v ? 16 : 8; for (let i = 0; i < n; i++) { const a = i * TAU / n + az(-.2, .2), R = r * az(.88, 1.12), q = { x: p.x + Math.cos(a) * R, z: p.z + Math.sin(a) * R }; if (libre(q.x, q.z)) Z.chorro(Z.suelo(q), 2.5, az(5, 8), c, Z.Hollin, .3 + v * .3 + az(.1), 1.6); } } luz(V3(p.x, p.y + 5, p.z), c, 3, 40, 2.2);
}
function letrero(s, c) { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = 512; k.height = 72; x.font = '700 38px "Segoe UI",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = Math.min(500, x.measureText(s).width); x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#000c'; x.strokeText(s, 256, 38, 500); x.fillStyle = `rgb(${c.map(v => (v * .55 + .45) * 255 | 0)})`; x.fillText(s, 256, 38, 500); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; const m = new T.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false }), o = new T.Sprite(m); o.scale.set(.42, .059, 1); o.renderOrder = 20; o.w = w; return [o, m, t]; }
/// Cristal tallado que flota sobre su roca, con lo que da escrito encima.
export function cristal(p, c, texto) {
  const x = new Fijo(), k = new T.Color(...c), m = new T.MeshStandardMaterial({ color: k.clone().multiplyScalar(.45), emissive: k, emissiveIntensity: .55, roughness: .12, metalness: .1, flatShading: true }), g0 = az(6); x.mios = [m]; p = Z.suelo(p, 0); const n = x.pon(Z.pieza('cristal0'), m, p, giro(Y, g0), V3(1.7, 2.7, 1.7)); x.f.push((t, q) => { n.position.set(p.x, p.y + .75 + Math.sin(t * 1.6 + g0) * .12 - (1 - q) * 3, p.z); n.quaternion.setFromAxisAngle(Y, g0 + t * .5); const e = Math.max(.01, q); n.scale.set(1.7 * e, 2.7 * e, 1.7 * e); m.emissiveIntensity = .5 + .15 * Math.sin(t * 2.2); });
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + az(-.2, .2), cr = i % 2 === 0, r = az(.85, 1.15), q = Z.suelo({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, -.08), s = x.pon(Z.pieza(cr ? 'cristal1' : 'roca' + (i >> 1) % 2), cr ? m : Z.matP(3), q, giro(V3(Math.sin(a), 0, -Math.cos(a)), cr ? -.45 : 0).multiply(giro(Y, az(6))), cr ? V3(.6, az(.8, 1.2), .6) : az(.6, .9)); x.f.push((t, v) => s.position.set(q.x, q.y - (1 - v) * 1.5, q.z)); }
  let tj = 0; x.f.push(t => { if (x.fin >= 0) return; if (t > tj) { tj = t + .7; jiron(p, c, 1, 5, 2, 1, .2, .7, 1.6, .07, .1, .1); } FX.luces.push({ x: p.x, y: p.y + 2, z: p.z, r: c[0], g: c[1], b: c[2], f: 14, a: 7 }); });
  if (texto) { const [o, sm, te] = letrero(texto, c); o.position.set(p.x, p.y + 4.3, p.z); x.g.add(o); x.mios.push(sm, te); x.f.push((t, v) => { sm.opacity = v; }); } return x;
}
/// La bendicion elegida cae sobre cada uno.
export function bendice(a, c) { const p = a.pos.clone(); columna(a, c, 1.1, 9, 1.9); for (let i = 0; i < 2; i++) anilloAire(p, c, 2.6 + i, .8, .7, i * .25); espiral?.(a, c, 1.3, 3.2, 1.7, 3); luz(V3(p.x, p.y + 2, p.z), c, 1.2, 9, 1.6); }
