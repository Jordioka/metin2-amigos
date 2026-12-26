// Medida real de la pantalla. En el iPhone, abierta desde el icono, la pagina se queda corta por abajo
// lo que mide la barra de estado: ahi manda el tamano del aparato y no innerHeight.
import { tactil } from './util.js?v=ee962c83a7';
export const Pan = { an: innerWidth, al: innerHeight, gira: false };
let girado = null;
function mide() {
  let an = innerWidth, al = innerHeight; const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height);
  if (navigator.standalone) {
    const ancho = an > al, lar = ancho ? a : b, falta = lar - al;
    if (Math.abs(an - (ancho ? b : a)) < 2 && falta > 0 && falta < 110) { al = lar; if (girado !== ancho) { girado = ancho; refresca(); } }
  }
  const cambia = an !== Pan.an || al !== Pan.al; Pan.an = an; Pan.al = al; Pan.gira = tactil && an < al && a < 600;
  document.documentElement.style.setProperty('--al', al + 'px'); document.body.classList.toggle('gira', Pan.gira); return cambia;
}
// Volver a poner la etiqueta hace que el iPhone recalcule el alto.
function refresca() { const m = document.querySelector('meta[name=viewport]'), c = m.content; m.content = c.replace('viewport-fit=cover', 'viewport-fit=auto'); setTimeout(() => m.content = c, 60); }
const luego = () => { for (const t of [60, 250, 600, 1200]) setTimeout(() => { if (mide()) dispatchEvent(new Event('resize')); }, t); };
mide(); addEventListener('resize', mide); addEventListener('orientationchange', luego); addEventListener('pageshow', luego); document.addEventListener('visibilitychange', luego);
addEventListener('scroll', () => { if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) scrollTo(0, 0); });
/// En el movil: pantalla completa y sujeta en horizontal, donde el navegador lo permita. Solo vale desde un toque.
export async function horizontal() {
  if (!tactil) return; const d = document, e = d.documentElement;
  try { if (!d.fullscreenElement && !d.webkitFullscreenElement && !navigator.standalone) await (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e, { navigationUI: 'hide' }); } catch { }
  try { await screen.orientation?.lock?.('landscape'); } catch { }
}
