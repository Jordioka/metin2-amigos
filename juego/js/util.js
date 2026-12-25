// Cuentas y utilidades comunes.
export const V = (document.querySelector('meta[name=version]') || {}).content || '1'; const VM = V + '.' + ((document.querySelector('meta[name=mapas]') || {}).content || '0'), VT = V + 't' + ((document.querySelector('meta[name=texturas]') || {}).content || '0'); // las texturas llevan version propia: al rehacerlas no se vuelve a bajar lo demas
/// Direccion de los ficheros del juego; vacia si salen del mismo sitio que la pagina (ver arranque.js).
export const BASE = window.M2BASE || '';
export const PI = Math.PI, TAU = PI * 2;
export const cla = (x, a, b) => x < a ? a : x > b ? b : x;
export const mez = (a, b, k) => a + (b - a) * k;
export const suave = (a, b, x) => { x = cla((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const angulo = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
export const hacia = (a, b, m) => { const d = angulo(b - a); return Math.abs(d) <= m ? b : a + Math.sign(d) * m; };
export const az = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const azn = n => Math.random() * n | 0;
export const dis = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const ahora = () => performance.now() / 1000;
export function azar(sem) { let s = sem >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ruidoI = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0; h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0; return ((h ^ h >>> 16) & 0xffff) / 65535; };
export function mancha(x, z) { x *= .11; z *= .11; const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return mez(mez(ruidoI(i, j), ruidoI(i + 1, j), a), mez(ruidoI(i, j + 1), ruidoI(i + 1, j + 1), a), b); }

// ---------- aparato ----------
const q = new URLSearchParams(location.search);
export const tactil = q.has('tactil') || matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
export const params = q;

// ---------- lectura de ficheros ----------
const cache = new Map(); let abiertas = 0; const espera = [], antes = []; export const carga = { n: 0, hechas: 0 };
function turno(ya) { if (abiertas < 12) { abiertas++; return Promise.resolve(); } return new Promise(r => (ya ? antes : espera).push(r)); }
function libre() { const r = antes.shift() || espera.shift(); if (r) r(); else abiertas--; }
export async function trae(u, como = 'arrayBuffer') {
  carga.n++; await turno(como !== 'blob'); // cuerpos y animaciones, antes que las texturas
  try {
    for (let i = 0; ; i++) {
      const ct = new AbortController(), tm = setTimeout(() => ct.abort(), 30000 + i * 15000);
      try { const r = await fetch(BASE + 'r/' + u + '?v=' + (u.startsWith('mapa/') ? VM : u.startsWith('t/') ? VT : V), { signal: ct.signal }); if (r.status === 404) return null; if (!r.ok) throw new Error(u + ' ' + r.status); return await r[como](); }
      catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 400 << i)); } finally { clearTimeout(tm); }
    }
  } finally { libre(); carga.hechas++; }
}
/// Una sola vez por fichero; los que fallan se pueden volver a pedir.
export function una(k, f) { let p = cache.get(k); if (!p) { p = f(); cache.set(k, p); p.catch(() => cache.delete(k)); } return p; }
/// Insiste con esperas cada vez mas largas mientras 'sigue' diga que aun hace falta: un corte de red no deja nada roto hasta recargar.
export async function terco(f, sigue = () => true) { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 40 || !sigue()) throw e; await new Promise(r => setTimeout(r, Math.min(15000, 1500 * (i + 1)))); if (!sigue()) throw e; } }
export const olvida = pre => { for (const k of cache.keys()) if (k.startsWith(pre)) cache.delete(k); };
export const json = u => una('j|' + u, () => trae(u, 'json'));

// ---------- guardado en el aparato ----------
export const guarda = (k, v) => { try { localStorage.setItem('m2.' + k, JSON.stringify(v)); } catch { } };
export const lee = (k, si) => { try { const s = localStorage.getItem('m2.' + k); return s == null ? si : JSON.parse(s); } catch { return si; } };
export const numero = n => Math.trunc(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export function tiempo(s) { s = Math.max(0, Math.floor(s)); const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m} min` : m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : s + ' s'; }

/// Red de seguridad del bucle: si una pieza falla, se apunta y el resto del fotograma sigue. Antes, un solo error dejaba la imagen congelada para siempre.
const fallos = new Map(); let cartel = null;
export function fallo(n, e) {
  const l = String(e?.stack || '').split('\n').map(x => x.trim().replace(/^at /, '').replace(/https?:\S*\/([\w.]+)(\?[^:\s)]*)?/g, '$1')).filter(x => x && !x.includes(e?.message || '\0')).slice(0, 3).join(' < '), k = n + ': ' + (e?.message || e) + ' @ ' + l, v = (fallos.get(k) || 0) + 1; if (fallos.size > 30 && v === 1) return; fallos.set(k, v); if (v > 1) return; console.warn('fallo', k);
  if (!cartel) { cartel = document.createElement('div'); cartel.style.cssText = 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);max-width:62vw;z-index:99;font:10px/1.25 monospace;color:#ffb0a0;background:rgba(0,0,0,.72);padding:3px 6px;pointer-events:none;word-break:break-all'; document.body.append(cartel); } cartel.textContent = [...fallos.keys()].slice(-3).join('  ||  ').slice(0, 520); cartel.style.display = ''; clearTimeout(cartel.t); cartel.t = setTimeout(() => cartel.style.display = 'none', 25000);
}
export const salva = (n, f) => { try { return f(); } catch (e) { fallo(n, e); } };
export const listaFallos = () => [...fallos];
