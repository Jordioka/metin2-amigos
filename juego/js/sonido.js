// Sonido en su sitio y musica con cambio suave. El navegador solo deja sonar tras el primer toque.
import { una, trae, V, BASE } from './util.js'; import { op } from './ajustes.js';
let ctx = null, sal = null; const ult = new Map(), bufs = new Map(); export const oido = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
export function despierta() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); sal = ctx.createGain(); const c = ctx.createDynamicsCompressor(); sal.connect(c); c.connect(ctx.destination); volumenes(); } catch { return; } } if (ctx.state !== 'running') ctx.resume(); if (pend) { const [f, v] = pend; pend = null; musica(f, v); } else if (mus?.paused && cual) mus.play().catch(() => { }); }
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, despierta, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { ctx?.suspend(); mus?.pause(); } else { ctx?.resume(); if (cual) mus?.play().catch(() => { }); } });
const url = f => f.toLowerCase().replace(/\\/g, '/').replace(/^d:\//, '').replace(/[ #+%&]/g, '_').replace(/\.(wav|mp3)$/, '');
async function pista(f) { f = url(f); if (bufs.has(f)) return bufs.get(f); const b = await una('s|' + f, async () => { const d = await trae('s/' + f + '.mp3'); return d && ctx ? await ctx.decodeAudioData(d) : null; }).catch(() => null); if (bufs.size > 260) bufs.delete(bufs.keys().next().value); if (b) bufs.set(f, b); return b; }
function repite(f) { const t = performance.now(); if (t - (ult.get(f) || -99) < 60) return true; ult.set(f, t); return false; }
let vivos = 0; function toca(b, vol, tono, pan, bucle) { if (vivos > 40 && !bucle) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = tono; g.gain.value = vol; s.connect(g); if (pan !== null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sal); s.p = p; } else g.connect(sal); s.g = g; s.loop = !!bucle; vivos++; s.onended = () => { vivos--; g.disconnect(); }; s.start(); return s; }
export async function plano(f, vol = 1) { if (!ctx || op.efectos <= 0 || repite(f)) return; const b = await pista(f); if (b) toca(b, vol, 1, null); }
const lado = (x, z) => { const dx = x - oido.x, dz = z - oido.z, l = Math.hypot(dx, dz) || 1; return Math.max(-.85, Math.min(.85, (dx * oido.dx + dz * oido.dz) / l * Math.min(1, l / 6))); };
const caida = d => d > 45 ? 0 : Math.min(1, 7 / Math.max(7, d)) * (1 - Math.pow(d / 45, 4));
export async function en(f, p, vol = 1, tono = 1, encima = false) { if (!f || !ctx || op.efectos <= 0) return; const d = Math.hypot(p.x - oido.x, p.y - oido.y, p.z - oido.z); if (d > 45 || !encima && repite(f)) return; const b = await pista(f); if (b) toca(b, vol * caida(d), tono, lado(p.x, p.z)); }
let mus = null, cual = '', pend = null, volM = 1, tm = 0;
export function volumenes() { if (sal) sal.gain.value = op.efectos; if (mus) { mus.volume = Math.min(1, op.musica * volM); mus.muted = op.musica <= 0; } }
/// Musica del mapa: un elemento de audio para que no haya que descargarla entera.
export function musica(f, vol = 1) {
  f = f ? f.replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/\.mp3$/, '') : ''; volM = vol; if (f === cual && mus) { volumenes(); if (mus.paused) mus.play().catch(() => { }); return; } if (!ctx) { pend = [f, vol]; cual = ''; return; } cual = f; const v = mus; mus = null; if (v) { let k = v.volume; const t = setInterval(() => { k -= .04; if (k <= 0) { clearInterval(t); v.pause(); v.src = ''; } else v.volume = k; }, 60); } if (!f) return;
  const m = mus = new Audio(BASE + 'r/bgm/' + encodeURIComponent(f) + '.mp3?v=' + V); m.loop = true; m.volume = 0; m.muted = op.musica <= 0; m.onerror = () => { if (mus === m && f !== 'm2bg') { mus = null; cual = ''; musica('m2bg', vol); } }; m.play().catch(() => { pend = [f, vol]; }); let k = 0; clearInterval(tm); tm = setInterval(() => { k += .05; if (mus !== m || k >= 1) { clearInterval(tm); if (mus === m) volumenes(); return; } m.volume = Math.min(1, op.musica * volM) * k * k; }, 60);
}
/// Sonidos propios de cada mapa: agua, pajaros, fuego...
export class Ambiente {
  constructor(l) { this.l = l.map(s => ({ x: s[0], y: s[1], z: s[2], r: s[3], f: Array.isArray(s[4]) ? s[4] : [s[4]], m: s[5], i: s[6] || 10, t: 0, n: null })); this.q = 0; }
  mueve(dt) { if (!ctx || (this.q -= dt) > 0) return; this.q = .4; for (const s of this.l) { const d = Math.hypot(s.x - oido.x, s.y - oido.y, s.z - oido.z), dentro = d < s.r && op.efectos > 0; if (s.m === 0 || s.m === 'bucle' || s.m === 'loop') { if (dentro && !s.n) { s.n = 1; pista(s.f[0]).then(b => { if (!b || s.fin) { s.n = null; return; } s.n = toca(b, 0, 1, 0, true); }); } if (s.n?.g) { s.n.g.gain.value = dentro ? .5 * Math.pow(1 - d / s.r, .8) : 0; if (s.n.p) s.n.p.pan.value = lado(s.x, s.z); if (!dentro) { s.n.stop(); s.n = null; } } } else if (dentro && (s.t -= .4) <= 0) { s.t = s.i * (.6 + Math.random() * .8); const f = s.f[Math.random() * s.f.length | 0]; pista(f).then(b => b && toca(b, .5 * (1 - d / s.r), 1, lado(s.x, s.z))); } } }
  fin() { for (const s of this.l) { s.fin = true; s.n?.stop?.(); } this.l = []; }
}
