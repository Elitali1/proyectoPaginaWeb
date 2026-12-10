/*
 * Menú en PDF, armado en el momento.
 *
 * Se genera con los precios reales del local elegido (los mismos que ve la persona en pantalla), así
 * el archivo nunca queda desactualizado. No usa librerías: arma un PDF sencillo a mano con las dos
 * tipografías que todo lector de PDF trae incorporadas (Helvetica y Helvetica-Bold).
 *
 * Uso: window.descargarMenuPdf({ local: 'Nombre', direccion: '...', productos: [...] })
 */
(function () {
  'use strict';

  var ANCHO = 595, ALTO = 842;        // A4 en puntos (1 punto = 1/72 de pulgada)
  var MARGEN = 50;
  var BORDO = '0.478 0.180 0.157';    // #7A2E28 en RGB de 0 a 1
  var TINTA = '0.169 0.129 0.110';

  // Los PDF usan la codificación WinAnsi: se escapan los paréntesis y la barra, y lo que no entra se reemplaza
  function codificar(texto) {
    var salida = '';
    for (var i = 0; i < texto.length; i++) {
      var c = texto.charCodeAt(i);
      if (texto[i] === '(' || texto[i] === ')' || texto[i] === '\\') salida += '\\' + texto[i];
      else if (c >= 32 && c <= 126) salida += texto[i];
      else if (c >= 160 && c <= 255) salida += '\\' + c.toString(8).padStart(3, '0');
      else salida += '?';
    }
    return salida;
  }

  // Ancho aproximado en puntos: en Helvetica todos los dígitos miden 0,556 em, y el punto 0,278
  function anchoPrecio(texto, tam) {
    var total = 0;
    for (var i = 0; i < texto.length; i++) total += (texto[i] === '.' || texto[i] === ',') ? 0.278 : 0.556;
    return total * tam;
  }

  function formatearPrecio(numero) { return '$' + Number(numero).toLocaleString('es-AR'); }

  // Corta un nombre largo en renglones de unos 52 caracteres, sin partir palabras
  function partir(texto, max) {
    var renglones = [], actual = '';
    texto.split(' ').forEach(function (palabra) {
      if ((actual + ' ' + palabra).trim().length > max) { renglones.push(actual); actual = palabra; }
      else actual = (actual + ' ' + palabra).trim();
    });
    if (actual) renglones.push(actual);
    return renglones;
  }

  function armarPaginas(datos) {
    var paginas = [], p = null, y = 0;

    function nuevaPagina(primera) {
      p = [];
      paginas.push(p);
      // Franja bordó de encabezado
      p.push(BORDO + ' rg 0 ' + (ALTO - 90) + ' ' + ANCHO + ' 90 re f');
      p.push('BT /F2 26 Tf 1 0.97 0.9 rg ' + MARGEN + ' ' + (ALTO - 50) + ' Td (' + codificar('DONCHICHOPIZZA') + ') Tj ET');
      var sub = datos.local + (datos.direccion ? ' - ' + datos.direccion : '');
      p.push('BT /F1 11 Tf 1 0.97 0.9 rg ' + MARGEN + ' ' + (ALTO - 72) + ' Td (' + codificar(sub.slice(0, 80)) + ') Tj ET');
      y = ALTO - 125;
      if (!primera) return;
    }

    function pie() {
      var hoy = new Date().toLocaleDateString('es-AR');
      p.push('BT /F1 9 Tf 0.4 0.33 0.28 rg ' + MARGEN + ' 34 Td (' + codificar('Precios al ' + hoy + ', sujetos a cambios. www.donchichopizza.com.ar') + ') Tj ET');
    }

    nuevaPagina(true);

    var grupos = {};
    datos.productos.forEach(function (prod) {
      var cat = prod.categoria_nombre || 'Otros';
      (grupos[cat] = grupos[cat] || []).push(prod);
    });

    Object.keys(grupos).forEach(function (cat) {
      if (y < 110) { pie(); nuevaPagina(); }
      y -= 8;
      p.push('BT /F2 15 Tf ' + BORDO + ' rg ' + MARGEN + ' ' + y + ' Td (' + codificar(cat) + ') Tj ET');
      p.push(BORDO + ' RG 1.5 w ' + MARGEN + ' ' + (y - 5) + ' m ' + (ANCHO - MARGEN) + ' ' + (y - 5) + ' l S');
      y -= 24;

      grupos[cat].forEach(function (prod) {
        var renglones = partir(String(prod.nombre || ''), 52);
        var alto = renglones.length * 14 + 6;
        if (y - alto < 60) { pie(); nuevaPagina(); }
        renglones.forEach(function (r, i) {
          p.push('BT /F1 11.5 Tf ' + TINTA + ' rg ' + MARGEN + ' ' + (y - i * 14) + ' Td (' + codificar(r) + ') Tj ET');
        });
        var precio = formatearPrecio(prod.precio);
        var x = ANCHO - MARGEN - anchoPrecio(precio, 11.5);
        p.push('BT /F2 11.5 Tf ' + TINTA + ' rg ' + x.toFixed(1) + ' ' + y + ' Td (' + codificar(precio) + ') Tj ET');
        y -= alto;
      });
      y -= 6;
    });

    pie();
    return paginas;
  }

  // Estructura de un PDF: objetos numerados + tabla de referencias (xref) con la posición de cada uno
  function construirPdf(paginas) {
    var objetos = [];
    function agregar(contenido) { objetos.push(contenido); return objetos.length; }

    var catalogo = agregar('');
    var arbol = agregar('');
    var f1 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    var f2 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    var ids = paginas.map(function (comandos) {
      var flujo = comandos.join('\n');
      var contenido = agregar('<< /Length ' + flujo.length + ' >>\nstream\n' + flujo + '\nendstream');
      return agregar('<< /Type /Page /Parent ' + arbol + ' 0 R /MediaBox [0 0 ' + ANCHO + ' ' + ALTO + '] /Contents ' + contenido + ' 0 R /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> >>');
    });

    objetos[catalogo - 1] = '<< /Type /Catalog /Pages ' + arbol + ' 0 R >>';
    objetos[arbol - 1] = '<< /Type /Pages /Kids [' + ids.map(function (i) { return i + ' 0 R'; }).join(' ') + '] /Count ' + ids.length + ' >>';

    var pdf = '%PDF-1.4\n', posiciones = [];
    objetos.forEach(function (o, i) {
      posiciones.push(pdf.length);
      pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n';
    });
    var inicioXref = pdf.length;
    pdf += 'xref\n0 ' + (objetos.length + 1) + '\n0000000000 65535 f \n';
    posiciones.forEach(function (pos) { pdf += String(pos).padStart(10, '0') + ' 00000 n \n'; });
    pdf += 'trailer\n<< /Size ' + (objetos.length + 1) + ' /Root ' + catalogo + ' 0 R >>\nstartxref\n' + inicioXref + '\n%%EOF';
    return pdf;
  }

  window.descargarMenuPdf = function (datos) {
    if (!datos || !Array.isArray(datos.productos) || !datos.productos.length) return false;
    var pdf = construirPdf(armarPaginas(datos));
    // Cada caracter del PDF ocupa un byte (todo es ASCII), así que el Blob mide lo que se calculó
    var bytes = new Uint8Array(pdf.length);
    for (var i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 255;
    var url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = 'menu-' + String(datos.local).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    return true;
  };
})();
