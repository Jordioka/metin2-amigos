// Cofre de las mazmorras: cerrado, vivo, abierto, arca sellada y mimico. Mismos movimientos que juego/src/Juego/Cofre.cs.
import * as T from '../lib/three.module.js'; import { FX } from './efectos.js?v=f6bf081fb1'; import { cla, PI, TAU } from './util.js?v=f6bf081fb1'; import * as Z from './piezas.js?v=f6bf081fb1'; import { jiron, luz, columna, anilloAire, espiral } from './hechizos.js?v=f6bf081fb1'; import * as So from './sonido.js?v=f6bf081fb1';
const Oro = [1, .72, .22], V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); let mM, mO, mJ; const golpe = { value: 0 };
export function premia(p, f) { p = Z.suelo(p, 0); columna({ pos: p }, Oro, .8 * f, 7 * f, 1.8); anilloAire(p, Oro, 2.6 * f, .8, .7); espiral?.({ pos: p }, Oro, 1.1 * f, 3 * f, 1.6, 3); jiron(V3(p.x, p.y + .9, p.z), Oro, 1, 26, 1.3, .4, .4, 3, 6, .11, .6, -9); luz(V3(p.x, p.y + 1.6, p.z), Oro, 1.2 * f, 9 * f, 1.8); }
export class Cofre {
  constructor(p, est, a, yo) {
    this.est = est; this.de = a; this.t = a ? 1 : 0; this.tE = 0; this.ab = a ? 1.2 : 0; this.meta = 0; this.salto = 0; this.fin = -1; this.d0 = Math.random() * 5; mM ||= Z.matC(0); mO ||= Z.matC(.5); mJ ||= new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.5, .15), toneMapped: false });
    const g = this.g = new T.Group(), cu = this.cu = new T.Group(), bi = this.bi = new T.Group(), pon = (n, q, m) => { const x = new T.Mesh(Z.pieza('cofre_' + n), m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; q.add(x); return x; }; g.add(cu); cu.add(bi); bi.position.set(0, .62, -.43); this.mm = [pon('caja', cu, mM), pon('tapa', bi, mM)];
    if (est === 1 || a) { pon('diente0', cu, mM); pon('diente1', bi, mM); this.oj = pon('ojos', bi, mJ); } if (a) this.le = pon('lengua', cu, mM); else if (est !== 1) pon('oro', cu, mO);
    if (!a) { const q = Z.suelo(p, 0); g.position.copy(q); const y = yo; if (y) g.rotation.y = Math.atan2(y.x - q.x, y.z - q.z); } FX.esc.add(g); FX.pasos.push(dt => this.paso(Math.min(dt, .05))); this.paso(0);
  }
  abre(q) { this.est = q; this.tE = this.t; this.meta = 1.95; premia(this.g.position, q === 5 ? 2 : 1); So.plano('sound/ui/quest_success', .8); }
  cierra() { if (this.fin < 0) this.fin = this.t; } fuera() { this.ya = true; this.g.removeFromParent(); return false; }
  paso(dt) {
    if (this.ya) return false; this.t += dt; const t = this.t, a = this.de; let k = this.fin >= 0 ? 1 - (t - this.fin) / .5 : 1, sq = 1, sy = 0, inc = 0; if (k <= 0) return this.fuera();
    if (a) {
      if (a.fuera) return this.fuera(); if (a.C) a.C.g.visible = false; this.g.position.copy(a.pos); this.g.rotation.y = a.guinada; const go = a.golpe || 0;
      if (a.muerto) { if (!this.tE) { this.tE = t; premia(a.pos, .6); } const q = t - this.tE; this.meta = 2.2; k = q < 1.6 ? 1 : Math.max(0, 1 - (q - 1.6) / .7); sq = 1 - .25 * Math.exp(-q * 5) * Math.cos(q * 22); }
      else if (a.acc && a.acc.g?.length) { const q = cla(a.tAcc / Math.max(.3, a.acc.d || 1), 0, 1); this.meta = q < .45 ? 1.25 : .02; if (q >= .45 && q < .6) this.ab *= .4; inc = q < .45 ? -.35 * q / .45 : .5 * (1 - q) / .55; sy = Math.sin(q * PI) * .45; }
      else if (a.anda) { this.salto += dt * 2.3; const q = this.salto % 1; sy = Math.sin(q * PI) * .55; this.meta = .25 + .5 * Math.sin(q * PI); sq = 1 + .14 * Math.sin(q * TAU); }
      else { this.meta = .32 + .12 * Math.sin(t * 3); sq = 1 + .03 * Math.sin(t * 3); }
      sq -= go * .3; this.le.rotation.set(Math.sin(t * 5) * .06, Math.sin(t * 2.7) * .16, 0); this.le.visible = this.ab > .12; this.le.scale.z = cla(this.ab * 2.2, .1, 1.1);
    } else if (this.est === 1) { const q = (t + this.d0) % 4.2; this.meta = q < 1.1 ? .2 * Math.sin(q / 1.1 * PI) : 0; sq = 1 + .022 * Math.sin((t + this.d0) * 2.4); if (q > 1.1 && q < 1.5) inc = .03 * Math.sin(q * 60); }
    const p = this.g.position; if (this.est === 2 || this.est === 5) { const q = t - this.tE; sq = 1 + .12 * Math.exp(-q * 5) * Math.sin(q * 18); FX.luces.push({ x: p.x, y: p.y + 1.6, z: p.z, r: 1, g: .72, b: .3, f: 14 * k * cla(q * 2, 0, 1), a: 7 }); } else if (this.est === 4) FX.luces.push({ x: p.x, y: p.y + 2, z: p.z, r: .55, g: .75, b: 1, f: 9 + 3 * Math.sin(t * 2.1), a: 8 });
    this.ab += (this.meta - this.ab) * (1 - Math.exp(-dt * (a ? 16 : 7))); this.bi.rotation.x = -this.ab; const en = a ? 1 : cla(t / .45, 0, 1), s = (this.est > 3 ? 1.9 : a ? 1.55 : 1.25) * Math.max(.01, k * en * en * (3 - 2 * en)); this.cu.scale.set(s * (2 - sq), s * sq, s * (2 - sq)); this.cu.position.y = sy; this.cu.rotation.x = inc; if (this.oj) this.oj.visible = this.ab > .06;
  }
}
