/*
 * Animaciones al hacer scroll con la librería AOS (cargada desde cdnjs).
 * Si la librería no se pudo descargar (sin internet) o la persona pidió menos movimiento, los elementos
 * con data-aos se muestran igual, sin animación: así el contenido nunca queda oculto.
 */
document.addEventListener('DOMContentLoaded', () => {
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (window.AOS && !sinMovimiento) {
    window.AOS.init({ duration: 600, once: true, offset: 60 });
    return;
  }

  document.querySelectorAll('[data-aos]').forEach((elemento) => {
    elemento.removeAttribute('data-aos');
    elemento.classList.add('aos-animate');
  });
});
