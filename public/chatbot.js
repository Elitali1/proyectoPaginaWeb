/*
 * Asistente virtual (chat por reglas).
 *
 * No usa inteligencia artificial ni servicios externos: reconoce palabras clave en lo que escribe la
 * persona (horarios, dirección, pedidos, envíos, pagos, menú, contacto) y responde con los datos reales
 * de los locales, que pide a /sucursales/publico la primera vez que se abre el chat. Si no entiende,
 * ofrece las preguntas frecuentes y el contacto.
 *
 * Accesibilidad: el panel es un diálogo con etiqueta, los mensajes están en una región aria-live y se usa
 * todo con teclado (Escape lo cierra y devuelve el foco al botón).
 */
(function () {
  'use strict';

  var API = window.location.origin;
  var locales = null;      // se completa al abrir el chat por primera vez
  var panel, registro, boton, campo;

  // Pasa a minúsculas y quita acentos para comparar ("Envío" = "envio")
  function normalizar(texto) {
    return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  // Une datos de cada local en un texto; con un solo local no repite el nombre
  function porLocal(campoLocal, plantilla, vacio) {
    var conDato = (locales || []).filter(function (l) { return l[campoLocal]; });
    if (!conDato.length) return vacio;
    if (conDato.length === 1) return plantilla(conDato[0], false);
    return conDato.map(function (l) { return plantilla(l, true); }).join('\n');
  }

  function telefono(numero) {
    var digitos = String(numero || '').replace(/\D/g, '');
    return digitos.length >= 11 && digitos.length <= 15 ? digitos : null;
  }

  // Cada tema: palabras que lo activan, la respuesta y, si corresponde, un enlace útil
  var TEMAS = [
    {
      id: 'horario',
      palabras: ['horario', 'hora', 'abren', 'abierto', 'cierran', 'cerrado', 'dias', 'atienden'],
      respuesta: function () {
        return porLocal('horario', function (l, varios) { return (varios ? l.nombre + ': ' : 'Atendemos: ') + l.horario; },
          'Cada local tiene su horario. Lo ves en la página Visitanos.');
      },
      enlace: ['visitanos.html', 'Ver horarios y mapa']
    },
    {
      id: 'ubicacion',
      palabras: ['donde', 'direccion', 'ubicacion', 'llegar', 'mapa', 'queda', 'local', 'locales', 'sucursal'],
      respuesta: function () {
        return porLocal('direccion', function (l, varios) { return (varios ? l.nombre + ': ' : 'Estamos en ') + l.direccion; },
          'Estamos en Lanús Oeste, Buenos Aires. En Visitanos ves el mapa.');
      },
      enlace: ['visitanos.html', 'Ver el mapa']
    },
    {
      id: 'pedido',
      palabras: ['pedir', 'pedido', 'encargar', 'comprar', 'como hago', 'quiero'],
      respuesta: function () { return 'Entrá a "Armá tu pedido", elegí el local, sumá lo que quieras y mandalo por WhatsApp. Lo confirmamos con vos antes de prepararlo.'; },
      enlace: ['pedir.html?elegir=1', 'Armá tu pedido']
    },
    {
      id: 'envio',
      palabras: ['envio', 'delivery', 'domicilio', 'llevan', 'moto', 'cadete'],
      respuesta: function () { return 'Sí, hacemos envíos a domicilio. Al armar el pedido elegís retiro o envío, y el costo te lo confirmamos por WhatsApp.'; },
      enlace: ['preguntas-frecuentes.html', 'Preguntas frecuentes']
    },
    {
      id: 'pago',
      palabras: ['pago', 'pagar', 'efectivo', 'transferencia', 'tarjeta', 'mercado pago', 'cobran'],
      respuesta: function () { return 'Aceptamos efectivo o transferencia. Lo elegís al armar el pedido.'; },
      enlace: null
    },
    {
      id: 'menu',
      palabras: ['menu', 'carta', 'precio', 'precios', 'cuesta', 'sale', 'pizza', 'empanada', 'empanadas', 'mitad', 'molde', 'piedra', 'fugazzeta'],
      respuesta: function () { return 'Tenemos pizza a la piedra y al molde (también mitad y mitad) y empanadas caseras. Cada local tiene sus precios: elegí el tuyo en el menú, y ahí mismo lo podés descargar en PDF.'; },
      enlace: ['menu.html', 'Ver el menú']
    },
    {
      id: 'contacto',
      palabras: ['whatsapp', 'telefono', 'contacto', 'escribir', 'llamar', 'mensaje', 'consulta', 'reclamo'],
      respuesta: function () {
        var numeros = porLocal('whatsapp', function (l, varios) {
          var t = telefono(l.whatsapp);
          return t ? (varios ? l.nombre + ': +' + t : 'Nuestro WhatsApp: +' + t) : '';
        }, '');
        return (numeros ? numeros + '\n' : '') + 'También podés escribirnos desde la página de Contacto.';
      },
      enlace: ['contacto.html', 'Ir a Contacto']
    },
    {
      id: 'saludo',
      palabras: ['hola', 'buenas', 'buen dia', 'buenas tardes', 'buenas noches', 'que tal'],
      respuesta: function () { return '¡Hola! Soy el asistente de Donchichopizza. Preguntame por horarios, ubicación, pedidos, envíos o pagos.'; },
      enlace: null
    }
  ];

  var SUGERENCIAS = [['Horarios', 'horario'], ['Dónde están', 'ubicacion'], ['Cómo pedir', 'pedido'], ['Envíos', 'envio'], ['Formas de pago', 'pago']];

  function crear(etiqueta, clase, texto) {
    var elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  // textContent (nunca innerHTML): lo que escribe la persona no puede inyectar HTML
  function agregarMensaje(texto, quien, enlace) {
    var burbuja = crear('div', 'chat-mensaje ' + quien);
    texto.split('\n').forEach(function (linea) { burbuja.appendChild(crear('p', '', linea)); });
    if (enlace) {
      var a = crear('a', 'chat-enlace', enlace[1]);
      a.href = enlace[0];
      burbuja.appendChild(a);
    }
    registro.appendChild(burbuja);
    registro.scrollTop = registro.scrollHeight;
  }

  function responder(pregunta) {
    var buscada = normalizar(pregunta);
    var tema = TEMAS.find(function (t) {
      return t.palabras.some(function (palabra) { return buscada.indexOf(palabra) !== -1; });
    });
    if (tema) agregarMensaje(tema.respuesta(), 'bot', tema.enlace);
    else agregarMensaje('No estoy seguro de haber entendido. Probá con una de las opciones o mirá las preguntas frecuentes.', 'bot', ['preguntas-frecuentes.html', 'Preguntas frecuentes']);
  }

  function cargarLocales() {
    if (locales !== null) return;
    locales = []; // evita pedirlos dos veces; si falla, responde con textos generales
    fetch(API + '/sucursales/publico')
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (lista) { if (Array.isArray(lista)) locales = lista; })
      .catch(function () { /* sin datos, las respuestas usan el texto general */ });
  }

  function abrir() {
    cargarLocales();
    panel.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    if (!registro.children.length) agregarMensaje('¡Hola! Soy el asistente de Donchichopizza. ¿En qué te ayudo?', 'bot');
    campo.focus();
  }

  function cerrar() {
    panel.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    boton.focus();
  }

  function construir() {
    boton = crear('button', 'chat-boton');
    boton.type = 'button';
    boton.setAttribute('aria-label', 'Abrir el asistente de ayuda');
    boton.setAttribute('aria-expanded', 'false');
    boton.setAttribute('aria-controls', 'chat-panel');
    boton.innerHTML = '<svg class="icono" aria-hidden="true" focusable="false"><use href="#i-chat"></use></svg>';

    panel = crear('section', 'chat-panel');
    panel.id = 'chat-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Asistente de Donchichopizza');
    panel.hidden = true;

    var cabecera = crear('div', 'chat-cabecera');
    cabecera.appendChild(crear('strong', 'chat-titulo', 'Asistente'));
    var cerrarBtn = crear('button', 'chat-cerrar');
    cerrarBtn.type = 'button';
    cerrarBtn.innerHTML = '<svg class="icono" aria-hidden="true" focusable="false"><use href="#i-cerrar"></use></svg>';
    cerrarBtn.setAttribute('aria-label', 'Cerrar el asistente');
    cabecera.appendChild(cerrarBtn);

    registro = crear('div', 'chat-registro');
    registro.setAttribute('role', 'log');
    registro.setAttribute('aria-live', 'polite');

    var sugerencias = crear('div', 'chat-sugerencias');
    SUGERENCIAS.forEach(function (par) {
      var b = crear('button', 'chat-sugerencia', par[0]);
      b.type = 'button';
      b.addEventListener('click', function () {
        var tema = TEMAS.find(function (t) { return t.id === par[1]; });
        agregarMensaje(par[0], 'persona');
        agregarMensaje(tema.respuesta(), 'bot', tema.enlace);
      });
      sugerencias.appendChild(b);
    });

    var formulario = crear('form', 'chat-formulario');
    var etiqueta = crear('label', 'solo-lectores', 'Escribí tu pregunta');
    etiqueta.htmlFor = 'chat-campo';
    campo = crear('input');
    campo.type = 'text';
    campo.id = 'chat-campo';
    campo.autocomplete = 'off';
    campo.maxLength = 120;
    var enviar = crear('button', 'chat-enviar', 'Enviar');
    enviar.type = 'submit';
    formulario.append(etiqueta, campo, enviar);

    panel.append(cabecera, registro, sugerencias, formulario);
    document.body.append(boton, panel);

    boton.addEventListener('click', function () { if (panel.hidden) abrir(); else cerrar(); });
    cerrarBtn.addEventListener('click', cerrar);
    panel.addEventListener('keydown', function (evento) { if (evento.key === 'Escape') cerrar(); });
    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      var texto = campo.value.trim();
      if (!texto) return;
      campo.value = '';
      agregarMensaje(texto, 'persona');
      responder(texto);
    });
  }

  document.addEventListener('DOMContentLoaded', construir);
})();
