/*
 * Página de contacto.
 * 1) Formulario: valida cada campo, muestra el error junto al campo (accesible, con aria-invalid y foco en el
 *    primero) y envía el mensaje al servidor (POST /contacto), el mismo que usaba el formulario de Visitanos.
 * 2) "Datos del local": se arman con los locales activos (/sucursales/publico): dirección, horario y WhatsApp.
 */
(function () {
  'use strict';

  var API = window.location.origin;
  var EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function marcarError(idCampo, idError, mensaje) {
    var campo = document.getElementById(idCampo);
    document.getElementById(idError).textContent = mensaje;
    if (mensaje) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
    return mensaje ? idCampo : null;
  }

  function icono(nombre) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icono');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    uso.setAttribute('href', '#i-' + nombre);
    svg.appendChild(uso);
    return svg;
  }

  function fila(nombreIcono, contenido) {
    var li = document.createElement('li');
    li.appendChild(icono(nombreIcono));
    var span = document.createElement('span');
    if (typeof contenido === 'string') span.textContent = contenido; else span.appendChild(contenido);
    li.appendChild(span);
    return li;
  }

  function telefono(numero) {
    var d = String(numero || '').replace(/\D/g, '');
    return d.length >= 11 && d.length <= 15 ? d : null;
  }

  function pintarLocales(locales) {
    var cont = document.getElementById('datos-locales');
    cont.textContent = '';
    if (!locales.length) { var p = document.createElement('p'); p.className = 'menu-loading'; p.textContent = 'Escribinos desde el formulario y te respondemos.'; cont.appendChild(p); return; }
    locales.forEach(function (l) {
      if (locales.length > 1) { var t = document.createElement('h3'); t.textContent = l.nombre; cont.appendChild(t); }
      var ul = document.createElement('ul');
      ul.className = 'lista-datos';
      if (l.direccion) ul.appendChild(fila('ubicacion', l.direccion));
      if (l.horario) ul.appendChild(fila('reloj', l.horario));
      var tel = telefono(l.whatsapp);
      if (tel) {
        var a = document.createElement('a');
        a.href = 'https://wa.me/' + tel;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = '+' + tel;
        ul.appendChild(fila('whatsapp', a));
      }
      cont.appendChild(ul);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    fetch(API + '/sucursales/publico')
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (l) { pintarLocales(Array.isArray(l) ? l : []); })
      .catch(function () { pintarLocales([]); });

    var formulario = document.getElementById('formulario-contacto');
    var estado = document.getElementById('mensaje-contacto-estado');
    var boton = document.getElementById('btn-enviar-contacto');
    if (!formulario) return;

    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      estado.textContent = '';
      var nombre = formulario.nombre.value.trim();
      var email = formulario.email.value.trim();
      var motivo = formulario.motivo.options[formulario.motivo.selectedIndex].text;
      var texto = formulario.mensaje.value.trim();

      var fallas = [
        marcarError('contacto-nombre', 'error-contacto-nombre', nombre.length < 2 ? 'Escribí tu nombre.' : ''),
        marcarError('contacto-email', 'error-contacto-email', !EMAIL_VALIDO.test(email) ? 'Escribí un correo válido, por ejemplo nombre@correo.com.' : ''),
        marcarError('contacto-mensaje', 'error-contacto-mensaje', texto.length < 10 ? 'Escribí tu mensaje (al menos 10 letras).' : '')
      ].filter(Boolean);
      if (fallas.length) { document.getElementById(fallas[0]).focus(); return; }

      boton.disabled = true;
      var etiqueta = boton.querySelector('span');
      var textoOriginal = etiqueta.textContent;
      etiqueta.textContent = 'Enviando...';

      fetch(API + '/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: nombre, email: email, mensaje: 'Motivo: ' + motivo + '\n\n' + texto })
      })
        .then(function (r) { if (!r.ok) throw new Error(String(r.status)); })
        .then(function () { estado.textContent = '¡Mensaje enviado! Te vamos a responder a la brevedad.'; formulario.reset(); })
        .catch(function () { estado.textContent = 'No pudimos enviar el mensaje. Probá escribirnos por WhatsApp.'; })
        .then(function () { boton.disabled = false; etiqueta.textContent = textoOriginal; });
    });
  });
})();
