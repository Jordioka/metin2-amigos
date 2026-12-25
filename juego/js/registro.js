// Crear cuenta sin salir del juego: el mismo servicio de registro que usa la web.
import { Tx } from './datos.js?v=ae94f56d13'; import { h, bot, etq, suena } from './iu.js?v=ae94f56d13';
let base = '';
const pide = async (u, o = {}, ms = 12000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await fetch(u, { ...o, signal: c.signal }); } finally { clearTimeout(t); } };
async function servicio() {
  if (base) return base; const l = ['https://raw.githubusercontent.com/Jordioka/metin2-amigos/main/config.json']; if (location.hostname.endsWith('.github.io')) l.unshift('../config.json');
  for (const u of l) try { const b = (await (await pide(u + '?t=' + Date.now(), { cache: 'no-store' })).json()).base_url?.replace(/\/+$/, ''); if (!/^https:\/\/[a-z0-9.-]+$/.test(b || '')) continue; if ((await pide(b + '/api/status')).ok) return base = b; } catch { }
  return null;
}
const falta = d => !/^[A-Za-z0-9]{4,16}$/.test(d.login) ? 'El usuario debe tener de 4 a 16 letras o números.' : !/^[A-Za-z0-9!@#$%^&*()_.+=-]{6,16}$/.test(d.password) ? 'La contraseña debe tener de 6 a 16 caracteres, sin espacios ni tildes.' : d.password !== d.otra ? 'Las contraseñas no coinciden.' : !/^[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9.-]{1,20}\.[A-Za-z]{2,10}$/.test(d.email) ? 'El correo no es válido.' : !/^\d{7}$/.test(d.delete_code) ? 'El código de borrado son 7 números.' : '';
/// Formulario; 'hecho' recibe el usuario creado y 'vuelve' cierra sin crear.
export function alta(hecho, vuelve) {
  const c = {}, campo = (k, t, o) => h('label', etq(t, 'gris peq'), c[k] = h('input', { name: k, autocapitalize: 'none', spellcheck: false, ...o })), es = h('div.estado'), ok = h('button.oro', { type: 'submit' }, Tx('Crear cuenta')), di = (s, mal) => { es.textContent = s; es.className = 'estado ' + (mal ? 'rojo' : 'oro'); };
  const manda = async () => {
    if (ok.disabled) return; const d = { login: c.login.value.trim(), password: c.password.value, otra: c.otra.value, email: c.email.value.trim(), delete_code: c.delete_code.value.trim() }, f = falta(d); if (f) return di(Tx(f), true); ok.disabled = true; di('…'); let e = 0;
    try { const b = await servicio(); if (b) { delete d.otra; e = (await pide(b + '/api/register', { method: 'POST', body: new URLSearchParams(d) }, 20000)).status; } } catch { base = ''; }
    ok.disabled = false; if (e === 200) { c.password.value = c.otra.value = ''; suena('click', .5); return hecho(d.login); } di(Tx(e === 409 ? 'Ese nombre de usuario ya existe.' : e === 429 ? 'Demasiados registros desde tu conexión. Prueba más tarde.' : 'No se puede crear la cuenta ahora mismo. Prueba más tarde.'), true);
  };
  return h('form.alta', { noValidate: true, onsubmit: e => { e.preventDefault(); manda(); } }, h('h2', Tx('Crear cuenta')), h('div.dosc', campo('login', Tx('Usuario'), { maxLength: 16, autocomplete: 'username' }), campo('email', Tx('Correo'), { type: 'email', maxLength: 64, autocomplete: 'email' }), campo('password', Tx('Contraseña'), { type: 'password', maxLength: 16, autocomplete: 'new-password' }), campo('otra', Tx('Repite la contraseña'), { type: 'password', maxLength: 16, autocomplete: 'new-password' }), campo('delete_code', Tx('Código de borrado (7 números)'), { inputMode: 'numeric', maxLength: 7, autocomplete: 'off' }), h('p.gris.peq', Tx('Apunta el código: el juego lo pide para borrar personajes.'))), h('div.fila', bot(Tx('Volver'), vuelve), Object.assign(ok, { className: 'oro crece' })), es);
}
