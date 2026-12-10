/*
 * Reseñas de clientes.
 * - Las reseñas "oficiales" se cargan en el arreglo RESENAS de más abajo.
 * - Las que deja cada persona se guardan en localStorage, solo en su navegador (no hay servidor).
 * El formulario valida cada campo y muestra el error junto al campo, con aria-invalid y foco en el primero.
 */
(function () {
  'use strict';

  const CLAVE_ALMACEN = 'dcp_resenas';
  const API = window.location.origin;

  // Reseñas REALES publicadas para todos. Para sumar una, agregá un objeto acá:
  //   { nombre: 'Nombre', puntaje: 5, comentario: 'Texto de la reseña', fecha: 'AAAA-MM-DD' }
  const RESENAS = [
  ];
  const par = (es) => es;

  function leerLocales() {
    try { return JSON.parse(localStorage.getItem(CLAVE_ALMACEN)) || []; } catch (error) { return []; }
  }

  function guardarLocales(lista) {
    try { localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(lista)); return true; } catch (error) { return false; }
  }

  function todas() {
    return [...leerLocales(), ...RESENAS].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  }

  function estrellas(cantidad) {
    const contenedor = document.createElement('span');
    contenedor.className = 'estrellas';
    contenedor.setAttribute('role', 'img');
    contenedor.setAttribute('aria-label', par(`${cantidad} de 5 estrellas`, `${cantidad} out of 5 stars`));
    for (let i = 1; i <= 5; i += 1) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', `icono estrella${i <= cantidad ? ' llena' : ''}`);
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const uso = document.createElementNS(ns, 'use');
      uso.setAttribute('href', '#i-estrella');
      svg.appendChild(uso);
      contenedor.appendChild(svg);
    }
    return contenedor;
  }

  function dibujar() {
    const lista = document.getElementById('lista-resenas');
    const vacio = document.getElementById('resenas-vacio');
    const resumen = document.getElementById('resumen-resenas');
    if (!lista) return;

    const resenas = todas();
    lista.textContent = '';
    vacio.hidden = resenas.length > 0;

    if (resenas.length) {
      const promedio = resenas.reduce((suma, r) => suma + Number(r.puntaje), 0) / resenas.length;
      resumen.textContent = par(
        `Puntaje promedio: ${promedio.toFixed(1)} de 5 (${resenas.length} ${resenas.length === 1 ? 'reseña' : 'reseñas'})`,
        `Average rating: ${promedio.toFixed(1)} out of 5 (${resenas.length} ${resenas.length === 1 ? 'review' : 'reviews'})`
      );
    } else {
      resumen.textContent = '';
    }

    resenas.forEach((r) => {
      const item = document.createElement('li');
      item.className = 'resena';
      const cabecera = document.createElement('div');
      cabecera.className = 'resena-cabecera';
      const nombre = document.createElement('strong');
      nombre.textContent = r.nombre;
      const fecha = document.createElement('time');
      fecha.dateTime = r.fecha;
      fecha.textContent = r.fecha;
      cabecera.append(nombre, estrellas(Number(r.puntaje)), fecha);
      const texto = document.createElement('p');
      texto.textContent = r.comentario;
      item.append(cabecera, texto);
      lista.appendChild(item);
    });
  }

  function mostrarError(idCampo, idError, mensaje) {
    const campo = document.getElementById(idCampo);
    const error = document.getElementById(idError);
    if (error) error.textContent = mensaje;
    if (campo) {
      if (mensaje) campo.setAttribute('aria-invalid', 'true');
      else campo.removeAttribute('aria-invalid');
    }
  }

  function validar(formulario) {
    const nombre = formulario.nombre.value.trim();
    const comentario = formulario.comentario.value.trim();
    const puntaje = formulario.puntaje.value;
    const errores = [];

    const errorNombre = nombre.length < 2 ? par('Escribí tu nombre (al menos 2 letras).', 'Enter your name (at least 2 letters).') : '';
    const errorPuntaje = !puntaje ? par('Elegí un puntaje de 1 a 5 estrellas.', 'Choose a rating from 1 to 5 stars.') : '';
    const errorTexto = comentario.length < 10 ? par('Contanos un poco más (al menos 10 letras).', 'Tell us a bit more (at least 10 characters).') : '';

    mostrarError('resena-nombre', 'error-resena-nombre', errorNombre);
    mostrarError('puntaje-5', 'error-resena-puntaje', errorPuntaje);
    mostrarError('resena-texto', 'error-resena-texto', errorTexto);

    if (errorNombre) errores.push('resena-nombre');
    if (errorPuntaje) errores.push('puntaje-5');
    if (errorTexto) errores.push('resena-texto');
    if (errores.length) document.getElementById(errores[0]).focus();
    return errores.length === 0;
  }

  // Tras dejar la reseña, se ofrece mandarla por WhatsApp para que se publique en el sitio
  function ofrecerWhatsApp(resena) {
    const contenedor = document.getElementById('resena-whatsapp');
    if (!contenedor) return;
    fetch(`${API}/sucursales/publico`)
      .then(r => r.json())
      .then(locales => {
        const local = (Array.isArray(locales) ? locales : []).find(l => String(l.whatsapp || '').replace(/\D/g, '').length >= 11);
        if (!local) return;
        const numero = String(local.whatsapp).replace(/\D/g, '');
        const texto = `Hola! Dejo mi reseña de Donchichopizza (${resena.puntaje} de 5): ${resena.comentario} - ${resena.nombre}`;
        contenedor.textContent = '';
        const a = document.createElement('a');
        a.className = 'h-btn contorno';
        a.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Mandarla por WhatsApp para que la publiquemos';
        contenedor.appendChild(a);
        contenedor.hidden = false;
      })
      .catch(() => { /* sin WhatsApp: la reseña igual queda guardada en este navegador */ });
  }

  document.addEventListener('DOMContentLoaded', () => {
    dibujar();
    const formulario = document.getElementById('form-resena');
    const estado = document.getElementById('estado-resena');
    if (!formulario) return;

    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      estado.textContent = '';
      if (!validar(formulario)) return;

      const nueva = {
        nombre: formulario.nombre.value.trim(),
        puntaje: Number(formulario.puntaje.value),
        comentario: formulario.comentario.value.trim(),
        fecha: new Date().toISOString().slice(0, 10)
      };
      const guardada = guardarLocales([nueva, ...leerLocales()]);
      formulario.reset();
      dibujar();
      ofrecerWhatsApp(nueva);
      estado.textContent = guardada
        ? par('¡Gracias! Tu reseña ya aparece en la lista.', 'Thank you! Your review now appears in the list.')
        : par('Tu reseña se muestra, pero este navegador no permite guardarla.', 'Your review is shown, but this browser does not allow saving it.');
    });

    document.addEventListener('dcp:idioma', dibujar);
  });
})();
