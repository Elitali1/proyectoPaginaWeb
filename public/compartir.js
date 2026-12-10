/*
 * Botones para compartir la página en redes.
 * Los enlaces de WhatsApp, Facebook y X se completan con la dirección de la página actual. El botón
 * "Compartir" (menú nativo del celular) solo aparece si el navegador lo permite.
 */
document.addEventListener('DOMContentLoaded', () => {
  const url = location.href.split('#')[0];
  const titulo = document.title;
  const aviso = document.getElementById('estado-compartir');

  const direcciones = {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    x: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(titulo)}`
  };

  function avisar(mensaje) {
    if (!aviso) return;
    aviso.textContent = window.DCP ? window.DCP.texto(mensaje) : mensaje;
    setTimeout(() => { aviso.textContent = ''; }, 3500);
  }

  document.querySelectorAll('a[data-compartir]').forEach((enlace) => {
    const destino = direcciones[enlace.dataset.compartir];
    if (destino) enlace.href = destino;
  });

  const botonCopiar = document.querySelector('button[data-compartir="copiar"]');
  if (botonCopiar) {
    botonCopiar.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(url);
        avisar('Enlace copiado.');
      } catch (error) {
        avisar('No se pudo copiar. Copialo desde la barra de direcciones.');
      }
    });
  }

  const botonNativo = document.querySelector('button[data-compartir="nativo"]');
  if (botonNativo && navigator.share) {
    botonNativo.hidden = false;
    botonNativo.addEventListener('click', () => {
      navigator.share({ title: titulo, url }).catch(() => { /* la persona canceló: no es un error */ });
    });
  }
});
