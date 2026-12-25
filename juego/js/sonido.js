// Sonido en su sitio y musica con cambio suave. El navegador solo deja sonar tras el primer toque.
import { una, trae, V, BASE } from './util.js?v=f6bf081fb1'; import { op } from './ajustes.js?v=f6bf081fb1';
let ctx = null, sal = null; const ult = new Map(), bufs = new Map(); export const oido = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
export function despierta() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); sal = ctx.createGain(); const c = ctx.createDynamicsCompressor(); sal.connect(c); c.connect(ctx.destination); volumenes(); } catch { return; } } if (ctx.state !== 'running') ctx.resume(); enciende(); }
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, despierta, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { ctx?.suspend(); mus.pause(); } else { ctx?.resume(); if (puesta && !plan) mus.play().catch(() => { }); } });
const url = f => f.toLowerCase().replace(/\\/g, '/').replace(/^d:\//, '').replace(/[ #+%&]/g, '_').replace(/\.(wav|mp3)$/, '');
async function pista(f) { f = url(f); if (bufs.has(f)) return bufs.get(f); const b = await una('s|' + f, async () => { const d = await trae('s/' + f + '.mp3'); return d && ctx ? await ctx.decodeAudioData(d) : null; }).catch(() => null); if (bufs.size > 260) bufs.delete(bufs.keys().next().value); if (b) bufs.set(f, b); return b; }
function repite(f) { const t = performance.now(); if (t - (ult.get(f) || -99) < 60) return true; ult.set(f, t); return false; }
let vivos = 0; function toca(b, vol, tono, pan, bucle) { if (vivos > 40 && !bucle) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = tono; g.gain.value = vol; s.connect(g); if (pan !== null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sal); s.p = p; } else g.connect(sal); s.g = g; s.loop = !!bucle; vivos++; s.onended = () => { vivos--; g.disconnect(); }; s.start(); return s; }
export async function plano(f, vol = 1) { if (!ctx || op.efectos <= 0 || repite(f)) return; const b = await pista(f); if (b) toca(b, vol, 1, null); }
const lado = (x, z) => { const dx = x - oido.x, dz = z - oido.z, l = Math.hypot(dx, dz) || 1; return Math.max(-.85, Math.min(.85, (dx * oido.dx + dz * oido.dz) / l * Math.min(1, l / 6))); };
const caida = d => d > 45 ? 0 : Math.min(1, 7 / Math.max(7, d)) * (1 - Math.pow(d / 45, 4));
export async function en(f, p, vol = 1, tono = 1, encima = false) { if (!f || !ctx || op.efectos <= 0) return; const d = Math.hypot(p.x - oido.x, p.y - oido.y, p.z - oido.z); if (d > 45 || !encima && repite(f)) return; const b = await pista(f); if (b) toca(b, vol * caida(d), tono, lado(p.x, p.z)); }
/// Musica: un solo reproductor para todas las canciones, porque el iPhone solo deja sonar al que se encendio con un toque.
/// cual: la que se ha pedido; puesta: la cargada (otra si la pedida no existe); suena: si de verdad esta sonando.
/// Si aun asi el movil no lo enciende, la cancion va por el mismo camino que los efectos (plan: fuente y volumen propios).
const mus = new Audio(); let cual = '', puesta = '', suena = false, volM = 1, tm = 0, plan = null, espera = 0; mus.loop = true; mus.preload = 'auto';
mus.addEventListener('playing', () => suena = true); mus.addEventListener('pause', () => suena = false); mus.addEventListener('error', () => { suena = false; if (puesta && puesta !== 'm2bg') carga('m2bg'); });
const alto = () => Math.min(1, Math.max(0, op.musica * volM)), pon = v => { if (plan) plan.g.gain.value = v; else mus.volume = v; };
export function volumenes() { if (sal) sal.gain.value = op.efectos; clearInterval(tm); pon(alto()); mus.muted = op.musica <= 0; }
function sube(de, a, fin) { clearInterval(tm); let k = 0; pon(de); tm = setInterval(() => { k = Math.min(1, k + .08); pon(de + (a - de) * k); if (k >= 1) { clearInterval(tm); fin?.(); } }, 60); }
function carga(f) { puesta = f; suena = false; if (plan) { porEfectos(f); return; } if (!f) { mus.pause(); return; } mus.src = BASE + 'r/bgm/' + encodeURIComponent(f) + '.mp3?v=' + V; mus.muted = op.musica <= 0; mus.play().catch(() => { }); sube(0, alto()); }
async function porEfectos(f) {
  if (!plan) { plan = { g: ctx.createGain(), s: null }; plan.g.connect(ctx.destination); mus.pause(); } plan.s?.stop(); plan.s = null; if (!f) return; const d = await trae('bgm/' + f + '.mp3').catch(() => null); if (puesta !== f) return; if (!d) { if (f !== 'm2bg') carga('m2bg'); return; }
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, b = await new O(1, 1, 24000).decodeAudioData(d).catch(() => null); if (!b || puesta !== f || plan.s) return; const s = plan.s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(plan.g); s.start(); suena = true; sube(0, alto());
}
/// En cada toque, mientras no suene: volver a encenderla.
function enciende() { if (!cual || suena || plan) return; if (puesta) mus.play().catch(() => { }); else carga(cual); clearTimeout(espera); espera = setTimeout(() => { if (!suena && !plan && puesta && mus.paused && !document.hidden) porEfectos(puesta); }, 2500); }
export function musica(f, vol = 1) {
  f = f ? f.replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/\.mp3$/, '') : ''; volM = vol; if (f === cual) { if (ctx) volumenes(); return; } cual = f; if (!ctx) return;
  if (suena) sube(alto(), 0, () => carga(cual)); else { carga(f); enciende(); }
}
/// Sonidos propios de cada mapa: agua, pajaros, fuego...
export class Ambiente {
  constructor(l) { this.l = l.map(s => ({ x: s[0], y: s[1], z: s[2], r: s[3], f: Array.isArray(s[4]) ? s[4] : [s[4]], m: s[5], i: s[6] || 10, t: 0, n: null })); this.q = 0; }
  mueve(dt) { if (!ctx || (this.q -= dt) > 0) return; this.q = .4; for (const s of this.l) { const d = Math.hypot(s.x - oido.x, s.y - oido.y, s.z - oido.z), dentro = d < s.r && op.efectos > 0; if (s.m === 0 || s.m === 'bucle' || s.m === 'loop') { if (dentro && !s.n) { s.n = 1; pista(s.f[0]).then(b => { if (!b || s.fin) { s.n = null; return; } s.n = toca(b, 0, 1, 0, true); }); } if (s.n?.g) { s.n.g.gain.value = dentro ? .5 * Math.pow(1 - d / s.r, .8) : 0; if (s.n.p) s.n.p.pan.value = lado(s.x, s.z); if (!dentro) { s.n.stop(); s.n = null; } } } else if (dentro && (s.t -= .4) <= 0) { s.t = s.i * (.6 + Math.random() * .8); const f = s.f[Math.random() * s.f.length | 0]; pista(f).then(b => b && toca(b, .5 * (1 - d / s.r), 1, lado(s.x, s.z))); } } }
  fin() { for (const s of this.l) { s.fin = true; s.n?.stop?.(); } this.l = []; }
}
/// Campanada de los mensajes privados, hecha aqui (mi y la). Suena tambien con la pestana detras: despierta el sonido un momento y lo vuelve a dormir.
let tTim = 0; export async function timbre(v = 1) {
  if (!ctx || op.efectos <= 0 || performance.now() - tTim < 400) return; tTim = performance.now(); try { if (ctx.state !== 'running') await ctx.resume(); } catch { return; }
  for (const [f, r] of [[1318.5, 0], [1760, .13]]) for (const [m, k] of [[1, .42], [2.01, .15], [3.98, .05]]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + r + .01; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * v, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .7); o.connect(g).connect(sal); o.start(t); o.stop(t + .75); }
  setTimeout(() => { if (document.hidden) ctx.suspend(); }, 1000);
}
