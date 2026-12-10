/*
 * Analítica del sitio público.
 *
 * 1) Analítica propia y privada: cuenta las visitas por página y los clics en los botones principales
 *    (.h-btn y .btn-hero) en ESTE navegador. No sale de la computadora de quien visita; sirve para probar.
 *    Se ve desde la consola del navegador con: DCP.analitica.resumen()
 * 2) Google Analytics 4: si en config.js se carga un gaId, se descarga gtag.js y se envían visitas y clics.
 *    REQUISITO: el servidor (servidor.js, helmet) bloquea scripts de otros sitios. Para que Google Analytics
 *    funcione hay que sumar en la política de seguridad:
 *      scriptSrc:  "https://www.googletagmanager.com"
 *      connectSrc: "'self'", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"
 *      imgSrc:     "https://*.google-analytics.com", "https://*.googletagmanager.com"
 *    Sin ese cambio el navegador bloquea Google Analytics y el sitio sigue andando igual.
 */
(function () {
  'use strict';

  var CLAVE = 'dcp_analitica';

  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || { paginas: {}, eventos: {} }; } catch (error) { return { paginas: {}, eventos: {} }; }
  }

  function guardar(datos) {
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (error) { /* sin almacenamiento */ }
  }

  function registrarVisita() {
    var datos = leer();
    var pagina = location.pathname.split('/').pop() || 'index.html';
    datos.paginas[pagina] = (datos.paginas[pagina] || 0) + 1;
    guardar(datos);
  }

  function registrarEvento(nombre) {
    var datos = leer();
    datos.eventos[nombre] = (datos.eventos[nombre] || 0) + 1;
    guardar(datos);
    if (typeof window.gtag === 'function') window.gtag('event', nombre);
  }

  function cargarGoogleAnalytics(id) {
    if (!/^G-[A-Z0-9]+$/.test(id)) return; // solo ids con formato válido
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  document.addEventListener('DOMContentLoaded', function () {
    registrarVisita();
    var gaId = window.DCP_CONFIG && window.DCP_CONFIG.gaId;
    if (gaId) cargarGoogleAnalytics(gaId);

    document.addEventListener('click', function (evento) {
      var boton = evento.target.closest('.h-btn, .btn-hero');
      if (boton) registrarEvento('clic:' + (boton.textContent || '').trim().slice(0, 40));
    });
  });

  window.DCP = Object.assign(window.DCP || {}, { analitica: { resumen: leer, registrarEvento: registrarEvento } });
})();
