/*
 * Modo claro / oscuro y control de la pantalla de carga.
 *
 * Este archivo se carga en el <head>, SIN defer, a propósito: tiene que correr antes de que el navegador
 * pinte la página. Si corriera al final, la persona vería un destello claro antes de pasar a oscuro.
 *
 * - Tema: por defecto se respeta la preferencia del sistema (prefers-color-scheme). Si la persona toca
 *   el botón, su elección queda en localStorage y manda sobre la del sistema. El CSS lee el atributo
 *   data-tema ("claro" u "oscuro") que se pone en <html>.
 * - Splash: se muestra una sola vez por pestaña (sessionStorage). Las siguientes veces que se vuelve
 *   al inicio, <html> recibe la clase "sin-splash" y el CSS lo oculta.
 */
(function () {
  'use strict';

  var CLAVE_TEMA = 'dcp_tema';
  var CLAVE_SPLASH = 'dcp_splash_visto';
  var raiz = document.documentElement;
  var sistemaOscuro = window.matchMedia('(prefers-color-scheme: dark)');

  // localStorage puede fallar (modo privado, cookies bloqueadas): siempre dentro de try/catch
  function leer(almacen, clave) {
    try { return window[almacen].getItem(clave); } catch (error) { return null; }
  }
  function escribir(almacen, clave, valor) {
    try { window[almacen].setItem(clave, valor); } catch (error) { /* sin almacenamiento */ }
  }

  function temaInicial() {
    var guardado = leer('localStorage', CLAVE_TEMA);
    if (guardado === 'claro' || guardado === 'oscuro') return guardado;
    return sistemaOscuro.matches ? 'oscuro' : 'claro';
  }

  function aplicar(tema) {
    raiz.setAttribute('data-tema', tema);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tema === 'oscuro' ? '#1E1412' : '#7A2E28');
    var boton = document.getElementById('btn-tema');
    if (!boton) return;
    var oscuro = tema === 'oscuro';
    boton.setAttribute('aria-pressed', String(oscuro));
    boton.setAttribute('aria-label', oscuro ? 'Activar modo claro' : 'Activar modo oscuro');
    boton.setAttribute('title', oscuro ? 'Activar modo claro' : 'Activar modo oscuro');
    // El botón muestra la acción que va a hacer: en modo oscuro ofrece el sol, y viceversa
    var uso = boton.querySelector('use');
    if (uso) uso.setAttribute('href', oscuro ? '#i-sol' : '#i-luna');
  }

  // 1) Antes de pintar: tema y splash
  aplicar(temaInicial());
  if (leer('sessionStorage', CLAVE_SPLASH)) raiz.classList.add('sin-splash');
  else escribir('sessionStorage', CLAVE_SPLASH, '1');

  // 2) Cuando el HTML ya existe: se conecta el botón
  document.addEventListener('DOMContentLoaded', function () {
    aplicar(raiz.getAttribute('data-tema') || 'claro');

    var boton = document.getElementById('btn-tema');
    if (boton) {
      boton.addEventListener('click', function () {
        var nuevo = raiz.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro';
        escribir('localStorage', CLAVE_TEMA, nuevo);
        aplicar(nuevo);
      });
    }

    // Si el sistema cambia de tema y la persona nunca eligió, se acompaña el cambio
    sistemaOscuro.addEventListener('change', function (evento) {
      if (!leer('localStorage', CLAVE_TEMA)) aplicar(evento.matches ? 'oscuro' : 'claro');
    });
  });
})();
