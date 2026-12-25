// Redondea las mallas de los jefes, igual que en PC: cada triangulo se parte en cuatro y los puntos nuevos se comban segun las normales (curvas PN).
// Los puntos partidos por la textura se comban igual en los dos lados; filos, cuernos y pinchos se quedan rectos.
import * as T from '../lib/three.module.js';
const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function redondea(sup, tam) {
  const k = 4000 / Math.max(.2, tam), M = 1 << 17, cl = (x, y, z) => ((Math.round(x * k) + 65536) * M + Math.round(y * k) + 65536) * M + Math.round(z * k) + 65536; // tres enteros en una clave
  const S = new Map(), vis = new Set(); for (const { geo: g } of sup) { const p = g.attributes.position, n = g.attributes.normal; if (!n) return null; for (let i = 0; i < p.count; i++) { const c = cl(p.getX(i), p.getY(i), p.getZ(i)), a = n.getX(i), b = n.getY(i), d = n.getZ(i), q = c + '|' + Math.round(a * 20) + ',' + Math.round(b * 20) + ',' + Math.round(d * 20); if (vis.has(q)) continue; vis.add(q); const s = S.get(c); if (s) { s[0] += a; s[1] += b; s[2] += d; s[3]++; } else S.set(c, [a, b, d, 1]); } }
  for (const s of S.values()) { const l = Math.hypot(s[0], s[1], s[2]) || 1e-9; s[3] = suave(.8, .96, l / s[3]); s[0] /= l; s[1] /= l; s[2] /= l; } const cero = [0, 0, 0, 0];
  return sup.map(({ geo: g }) => {
    const A = g.attributes, n0 = A.position.count, ix = g.index.array, P = Array.from(A.position.array), N = [], U = A.uv ? Array.from(A.uv.array) : null, H = A.skinIndex ? Array.from(A.skinIndex.array) : null, W = A.skinWeight ? Array.from(A.skinWeight.array) : null; for (let i = 0; i < n0; i++) N.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i));
    const med = new Map(), medio = (a, b) => {
      if (a > b) [a, b] = [b, a]; const c = a * M * 8 + b; let m = med.get(c); if (m !== undefined) return m; const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], ex = bx - ax, ey = by - ay, ez = bz - az; let x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2;
      const p = S.get(cl(ax, ay, az)) || cero, q = S.get(cl(bx, by, bz)) || cero, f = Math.min(p[3], q[3]) * suave(.02, .5, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]);
      if (f > 0) { const eq = ex * q[0] + ey * q[1] + ez * q[2], ep = ex * p[0] + ey * p[1] + ez * p[2]; let dx = (eq * q[0] - ep * p[0]) / 8, dy = (eq * q[1] - ep * p[1]) / 8, dz = (eq * q[2] - ep * p[2]) / 8; const l = Math.hypot(dx, dy, dz), t = Math.hypot(ex, ey, ez) * .16, e = f * (l > t ? t / l : 1); x += dx * e; y += dy * e; z += dz * e; }
      m = P.length / 3; P.push(x, y, z); let nx = N[a * 3] + N[b * 3], ny = N[a * 3 + 1] + N[b * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2]; const l = Math.hypot(nx, ny, nz); if (l > .01) N.push(nx / l, ny / l, nz / l); else N.push(N[a * 3], N[a * 3 + 1], N[a * 3 + 2]); if (U) U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2);
      if (H) { const h = new Map(); for (const v of [a, b]) for (let i = 0; i < 4; i++) { const w = W[v * 4 + i]; if (w) h.set(H[v * 4 + i], (h.get(H[v * 4 + i]) || 0) + w); } const l = [...h].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0) || 1; let r = 255; const w = l.map(e => { const v = Math.floor(e[1] / s * 255); r -= v; return v; }); if (w.length) w[0] += r; for (let i = 0; i < 4; i++) { H.push(l[i] ? l[i][0] : 0); W.push(w[i] || 0); } }
      med.set(c, m); return m;
    };
    const o = []; for (let i = 0; i + 2 < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], x = medio(a, b), y = medio(b, c), z = medio(c, a); o.push(a, x, z, x, b, y, z, y, c, x, y, z); }
    const r = new T.BufferGeometry(), n8 = new Int8Array(P.length / 3 * 4); for (let i = 0; i < N.length / 3; i++) for (let j = 0; j < 3; j++) n8[i * 4 + j] = Math.round(N[i * 3 + j] * 127); r.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); r.setAttribute('normal', new T.BufferAttribute(n8, 4, true)); if (U) r.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2));
    if (H) { r.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(H), 4)); r.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(W), 4, true)); } r.setIndex(new T.BufferAttribute(P.length / 3 < 65536 ? new Uint16Array(o) : new Uint32Array(o), 1)); r.boundingBox = g.boundingBox; r.boundingSphere = g.boundingSphere; return r;
  });
}
