// Menú del móvil, índice plegable de la guía y apartado en el que estás.
(function () {
  function pliega(boton, caja) {
    boton.addEventListener('click', function () {
      boton.setAttribute('aria-expanded', caja.classList.toggle('abierto'));
    });
    caja.addEventListener('click', function (e) {
      if (e.target.closest('a')) { caja.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && caja.classList.contains('abierto')) { caja.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); boton.focus(); }
    });
  }
  var barra = document.querySelector('.barra');
  pliega(barra.querySelector('.menu'), barra);

  var indice = document.querySelector('.wrap > nav');
  if (!indice) return;
  pliega(indice.querySelector('.indice'), indice);
  var enlaces = {}, destinos = [];
  indice.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var d = document.getElementById(a.hash.slice(1));
    if (d) { enlaces[d.id] = a; destinos.push(d); }
  });
  var actual = null, espera = false;
  function mira() {
    espera = false;
    var a = null, mejor = -Infinity;
    destinos.forEach(function (d) {
      if (!d.offsetParent) return;
      var y = d.getBoundingClientRect().top;
      if (y < 130 && y >= mejor) { mejor = y; a = enlaces[d.id]; }
    });
    if (a === actual) return;
    if (actual) actual.removeAttribute('aria-current');
    actual = a;
    if (!a) return;
    a.setAttribute('aria-current', 'true');
    if (indice.scrollHeight > indice.clientHeight) indice.scrollTop = a.offsetTop - indice.clientHeight / 2;
  }
  addEventListener('scroll', function () { if (!espera) { espera = true; requestAnimationFrame(mira); } }, { passive: true });
  mira();
})();
