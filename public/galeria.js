/*
 * Galería: filtros por tema y visor de fotos ampliadas.
 *
 * Las fotos salen de los productos que tienen imagen (/productos/publico), agrupadas por su categoría.
 * Solo comida: las bebidas y los extras no entran en la galería.
 * Los filtros se arman solos con las categorías que existan.
 * El visor usa el elemento <dialog>: el navegador se ocupa de atrapar el foco y de cerrarlo con Escape.
 * Con las flechas del teclado (o los botones) se pasa a la foto anterior o siguiente.
 */
(function () {
  'use strict';

  var API = window.location.origin;

  var lista = document.getElementById('galeria-lista');
  var filtros = document.getElementById('filtros-galeria');
  var visor = document.getElementById('visor');
  if (!lista || !filtros || !visor) return;

  var imagen = document.getElementById('visor-img');
  var pie = document.getElementById('visor-pie');
  var vacia = document.getElementById('galeria-vacia');
  var fotos = [];            // elementos <li> de la lista
  var indiceActual = 0;
  var botonQueAbrio = null;

  function crearFoto(dato, i) {
    var li = document.createElement('li');
    li.className = 'galeria-foto';
    li.dataset.tipo = dato.tema;
    var figura = document.createElement('figure');
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'galeria-boton';
    boton.dataset.indice = String(i);
    boton.setAttribute('aria-label', 'Ver en grande: ' + dato.nombre);
    var img = document.createElement('img');   // atributos por DOM: el nombre nunca se interpreta como HTML
    img.src = dato.src;
    img.alt = dato.nombre;
    img.loading = 'lazy';
    boton.appendChild(img);
    var leyenda = document.createElement('figcaption');
    leyenda.textContent = dato.nombre;
    figura.append(boton, leyenda);
    li.appendChild(figura);
    return li;
  }

  function filtrar(tema, botones) {
    var visibles = 0;
    fotos.forEach(function (foto) {
      var mostrar = tema === 'todas' || foto.dataset.tipo === tema;
      foto.hidden = !mostrar;
      if (mostrar) visibles += 1;
    });
    botones.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === tema)); });
    if (vacia) vacia.hidden = visibles > 0;
  }

  function fotosVisibles() { return fotos.filter(function (f) { return !f.hidden; }); }

  function mostrar(foto) {
    var img = foto.querySelector('img');
    var leyenda = foto.querySelector('figcaption');
    imagen.src = img.currentSrc || img.src;
    imagen.alt = img.alt;
    pie.textContent = leyenda ? leyenda.textContent : '';
    indiceActual = fotosVisibles().indexOf(foto);
  }

  function mover(paso) {
    var visibles = fotosVisibles();
    if (!visibles.length) return;
    mostrar(visibles[(indiceActual + paso + visibles.length) % visibles.length]);
  }

  function armar(datos) {
    lista.textContent = '';
    fotos = datos.map(function (d, i) { var li = crearFoto(d, i); lista.appendChild(li); return li; });

    var temas = [];
    datos.forEach(function (d) { if (temas.indexOf(d.tema) === -1) temas.push(d.tema); });
    filtros.textContent = '';
    var botones = ['todas'].concat(temas).map(function (tema) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'filtro';
      b.dataset.filtro = tema;
      b.textContent = tema === 'todas' ? 'Todas' : tema;
      b.setAttribute('aria-pressed', String(tema === 'todas'));
      filtros.appendChild(b);
      return b;
    });
    botones.forEach(function (b) { b.addEventListener('click', function () { filtrar(b.dataset.filtro, botones); }); });
  }

  lista.addEventListener('click', function (evento) {
    var boton = evento.target.closest('.galeria-boton');
    if (!boton) return;
    botonQueAbrio = boton;
    mostrar(boton.closest('.galeria-foto'));
    visor.showModal();
  });

  visor.querySelector('[data-cerrar]').addEventListener('click', function () { visor.close(); });
  visor.querySelector('[data-anterior]').addEventListener('click', function () { mover(-1); });
  visor.querySelector('[data-siguiente]').addEventListener('click', function () { mover(1); });
  visor.addEventListener('keydown', function (evento) {
    if (evento.key === 'ArrowLeft') mover(-1);
    if (evento.key === 'ArrowRight') mover(1);
  });
  // Un clic en el fondo oscuro (fuera de la foto) también cierra el visor
  visor.addEventListener('click', function (evento) { if (evento.target === visor) visor.close(); });
  // Al cerrar, el foco vuelve a la foto que se había tocado
  visor.addEventListener('close', function () { if (botonQueAbrio) botonQueAbrio.focus(); });

  fetch(API + '/productos/publico')
    .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(function (productos) { return Array.isArray(productos) ? productos : []; })
    .catch(function () { return []; })
    .then(function (productos) {
      var delMenu = productos.filter(function (p) { return p.imagen && !p.es_extra && !/^bebidas?$/i.test(p.categoria_nombre || ''); }).map(function (p) {
        return { src: p.imagen, nombre: p.nombre, tema: p.categoria_nombre || 'Otros' };
      });
      armar(delMenu);
    });
})();
