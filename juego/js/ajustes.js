// Calidad grafica y demas opciones, guardadas en el aparato.
import { lee, guarda, tactil } from './util.js?v=bf904303b8';
export const niveles = {
  baja:  { dpr: 1,    tex: 256, suelo: 256, normal: false, sombra: 0,    alcance: 150, hierba: 0,   maleza: 0,   luces: 0, brillo: false, msaa: false, onda: 0, actores: 26 },
  media: { dpr: 1.35, tex: 512, suelo: 256, normal: false, sombra: 1024, alcance: 230, hierba: .45, maleza: .5,  luces: 2, brillo: false, msaa: true,  onda: 1, actores: 45 },
  alta:  { dpr: 1.6,  tex: 512, suelo: 512, normal: true,  sombra: 2048, alcance: 420, hierba: .8,  maleza: .85, luces: 4, brillo: true,  msaa: true,  onda: 1, actores: 80 },
  ultra: { dpr: 2,    tex: 1024, suelo: 512, normal: true, sombra: 4096, alcance: 760, hierba: 1.2, maleza: 1.2, luces: 6, brillo: true,  msaa: true,  onda: 1, actores: 140 }
};
// En el movil los puntos son muy pequenos (3 por unidad): hace falta dibujar mas para que se vea nitido.
const fino = { baja: { dpr: 1.5, tex: 512, min: 1.2 }, media: { dpr: 2.25, tex: 1024, suelo: 512, min: 1.6 }, alta: { dpr: 2.5, tex: 1024, min: 1.8 }, ultra: { dpr: 3, min: 2 } };
const base = { calidad: '', idioma: '', efectos: .8, musica: .4, nombres: true, danos: true, sacude: true, fps: false, camara: 1, invierte: false, hud: 1, autoaim: true, casco: true, bot: { rango: 25, vida: 50, mana: 30, recoge: true, habs: [0, 0, 0, 0, 0, 0] }, usuario: '', grupo: '', guia: true, raton: 1, tamano: 1, zurdo: false };
export const op = Object.assign(base, lee('op', {})); op.dedo = tactil; export const guardaOp = () => guarda('op', op);
function propia(gl) {
  if (tactil) { const mem = navigator.deviceMemory || 6, n = navigator.hardwareConcurrency || 6; return mem <= 3 || n <= 4 ? 'baja' : 'media'; }
  const x = gl && gl.getExtension('WEBGL_debug_renderer_info'), r = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; return /SwiftShader|llvmpipe|Basic Render/i.test(r) ? 'baja' : /Intel|UHD|Iris|Mali|Adreno/i.test(r) && !/Arc/i.test(r) ? 'media' : 'alta';
}
export let cal = niveles.media, nivel = 'media';
export function ponCalidad(gl) { nivel = niveles[op.calidad] ? op.calidad : propia(gl); cal = { ...niveles[nivel], ...(tactil ? fino[nivel] : null) }; return cal; }
