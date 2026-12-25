// Primer paso: averiguar de donde salen los ficheros del juego. Servida por la pasarela, de ella misma;
// desde la web publica (GitHub Pages), del tunel cuya direccion esta en config.json.
// Safari anterior a iOS 16.4 no trae OffscreenCanvas: un lienzo normal sirve igual.
globalThis.OffscreenCanvas ||= function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const dice = s => { const e = document.querySelector('#ini span'); if (e) e.textContent = s; };
const pide = async (u, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { cache: 'no-store', signal: c.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); } };
async function busca() {
  const vistas = new Set();
  for (const c of ['../config.json', 'https://raw.githubusercontent.com/Jordioka/metin2-amigos/main/config.json']) {
    const u = (await pide(c + '?t=' + Date.now(), 8000))?.juego_url?.replace(/\/+$/, ''); if (!u || vistas.has(u) || !/^https:\/\/[a-z0-9.-]+$/.test(u)) continue; vistas.add(u);
    if (await pide(u + '/estado', 12000)) return u + '/';
  }
  return null;
}
if (location.hostname.endsWith('.github.io')) {
  dice('Buscando el servidor…'); let b; while (!(b = await busca())) { dice('El juego web está apagado ahora mismo. Se volverá a probar solo.'); await new Promise(r => setTimeout(r, 20000)); }
  window.M2BASE = b;
}
// En la web publica el navegador guarda los ficheros 10 minutos: se pregunta cual es la ultima version (version.json, que
// escribe a_la_web.ps1) y se piden con ella detras, para no jugar nunca con una vieja.
const v = location.hostname.endsWith('.github.io') ? (await pide('version.json?t=' + Date.now(), 8000))?.v : '';
if (v) document.querySelector('link[rel=stylesheet]').href = 'estilo.css?v=' + v;
await import('./principal.js' + (v ? '?v=' + v : ''));
