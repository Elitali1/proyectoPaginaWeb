/*
 * Buscador interno.
 *
 * El índice se arma en el momento, con lo que hay publicado hoy: baja las páginas públicas del propio sitio
 * (mismo origen), toma el título y el texto de <main>, separa cada pregunta frecuente como resultado propio
 * y suma los productos de cada local (/sucursales/publico y /productos/publico). Así, si cambiás un texto o
 * un precio, el buscador lo encuentra sin tener que regenerar nada.
 *
 * Ignora mayúsculas y acentos, acepta varias palabras (todas tienen que aparecer) y ordena por relevancia:
 * una coincidencia en el título vale más que una en el texto.
 */
(function () {
  'use strict';

  var API = window.location.origin;
  var PAGINAS = ['index.html', 'quienes-somos.html', 'procesos.html', 'visitanos.html', 'contacto.html', 'novedades.html', 'resenas.html', 'preguntas-frecuentes.html'];
  var indice = null; // promesa con las entradas; se arma una sola vez

  function normalizar(texto) {
    return String(texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function limpiar(texto) { return String(texto).replace(/\s+/g, ' ').trim(); }

  function traerJson(ruta) {
    return fetch(API + ruta).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  }

  function paginaAEntradas(archivo) {
    return fetch(API + '/' + archivo)
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var titulo = limpiar((doc.querySelector('h1') || doc.querySelector('title') || {}).textContent || archivo);
        var main = doc.querySelector('main');
        var entradas = [];
        if (main) {
          // Cada pregunta frecuente es un resultado propio que lleva a su página
          main.querySelectorAll('details.pregunta').forEach(function (d) {
            var pregunta = d.querySelector('summary');
            if (pregunta) entradas.push({ url: archivo, titulo: limpiar(pregunta.textContent), texto: limpiar(d.textContent) });
          });
          entradas.push({ url: archivo, titulo: titulo, texto: limpiar(main.textContent) });
        }
        return entradas;
      })
      .catch(function () { return []; });
  }

  function productosAEntradas() {
    return traerJson('/sucursales/publico').then(function (locales) {
      return Promise.all((Array.isArray(locales) ? locales : []).map(function (local) {
        return traerJson('/productos/publico?sucursal=' + encodeURIComponent(local.id)).then(function (productos) {
          return productos.filter(function (p) { return !p.es_extra; }).map(function (p) {
            return { url: 'menu.html?sucursal=' + encodeURIComponent(local.id), titulo: p.nombre, texto: (p.categoria_nombre || '') + ' · ' + local.nombre + ' · Producto del menú' };
          });
        }).catch(function () { return []; });
      })).then(function (listas) { return [].concat.apply([], listas); });
    }).catch(function () { return []; });
  }

  function armarIndice() {
    if (!indice) {
      indice = Promise.all(PAGINAS.map(paginaAEntradas).concat([productosAEntradas()])).then(function (listas) {
        var todas = [].concat.apply([], listas);
        todas.push({ url: 'menu.html', titulo: 'Menú', texto: 'Menú de cada local con sus precios. Descargá el menú en PDF.' });
        todas.push({ url: 'galeria.html', titulo: 'Galería', texto: 'Fotos de nuestras pizzas y empanadas.' });
        todas.push({ url: 'pedir.html?elegir=1', titulo: 'Armá tu pedido', texto: 'Pedí online y mandalo por WhatsApp. Retiro en el local o envío a domicilio.' });
        return todas;
      });
    }
    return indice;
  }

  function puntuar(entrada, palabras) {
    var titulo = normalizar(entrada.titulo);
    var texto = normalizar(entrada.texto);
    var puntos = 0;
    for (var i = 0; i < palabras.length; i++) {
      var enTitulo = titulo.indexOf(palabras[i]) !== -1;
      var enTexto = texto.indexOf(palabras[i]) !== -1;
      if (!enTitulo && !enTexto) return 0; // todas las palabras tienen que aparecer
      puntos += (enTitulo ? 5 : 0) + (enTexto ? 1 : 0);
    }
    return puntos;
  }

  // Recorta un fragmento del texto alrededor de la primera coincidencia
  function fragmento(texto, palabras) {
    var plano = normalizar(texto);
    var posiciones = palabras.map(function (p) { return plano.indexOf(p); }).filter(function (n) { return n >= 0; });
    var inicio = Math.max(0, (posiciones.length ? Math.min.apply(null, posiciones) : 0) - 40);
    return (inicio > 0 ? '…' : '') + texto.slice(inicio, inicio + 150) + (texto.length > inicio + 150 ? '…' : '');
  }

  // Marca las coincidencias con <mark> armando nodos (nunca innerHTML)
  function resaltar(contenedor, texto, palabras) {
    var plano = normalizar(texto);
    var rangos = [];
    palabras.forEach(function (palabra) {
      var pos = plano.indexOf(palabra);
      while (pos !== -1) { rangos.push([pos, pos + palabra.length]); pos = plano.indexOf(palabra, pos + palabra.length); }
    });
    rangos.sort(function (a, b) { return a[0] - b[0]; });
    var cursor = 0;
    rangos.forEach(function (r) {
      if (r[0] < cursor) return;
      contenedor.appendChild(document.createTextNode(texto.slice(cursor, r[0])));
      var marca = document.createElement('mark');
      marca.textContent = texto.slice(r[0], r[1]);
      contenedor.appendChild(marca);
      cursor = r[1];
    });
    contenedor.appendChild(document.createTextNode(texto.slice(cursor)));
  }

  var busquedaVigente = 0; // si se busca dos veces seguidas, solo se pinta la última

  function buscar(consulta) {
    var resultados = document.getElementById('resultados-busqueda');
    var estado = document.getElementById('estado-busqueda');
    var palabras = normalizar(consulta).split(/\s+/).filter(function (p) { return p.length >= 2; });
    resultados.textContent = '';
    if (!palabras.length) { estado.textContent = 'Escribí al menos una palabra de 2 letras.'; return; }

    var mia = ++busquedaVigente;
    estado.textContent = 'Buscando...';
    armarIndice().then(function (entradas) {
      if (mia !== busquedaVigente) return;
      var encontrados = entradas
        .map(function (e) { return { entrada: e, puntos: puntuar(e, palabras) }; })
        .filter(function (r) { return r.puntos > 0; })
        .sort(function (a, b) { return b.puntos - a.puntos; })
        .slice(0, 30);

      estado.textContent = encontrados.length
        ? encontrados.length + (encontrados.length === 1 ? ' resultado' : ' resultados') + ' para "' + consulta + '".'
        : 'No encontramos nada para "' + consulta + '". Probá con otra palabra.';

      encontrados.forEach(function (r) {
        var item = document.createElement('li');
        var enlace = document.createElement('a');
        enlace.href = r.entrada.url;
        enlace.textContent = r.entrada.titulo;
        var descripcion = document.createElement('p');
        resaltar(descripcion, fragmento(r.entrada.texto, palabras), palabras);
        item.append(enlace, descripcion);
        resultados.appendChild(item);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var formulario = document.getElementById('form-buscar');
    var campo = document.getElementById('campo-buscar');
    if (!formulario) return;

    campo.addEventListener('focus', armarIndice, { once: true }); // adelanta la descarga mientras la persona escribe

    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      var consulta = campo.value.trim();
      try { history.replaceState(null, '', '?q=' + encodeURIComponent(consulta)); } catch (error) { /* sin historial */ }
      buscar(consulta);
    });

    var inicial = new URLSearchParams(location.search).get('q');
    if (inicial) { campo.value = inicial; buscar(inicial); }
  });
})();
