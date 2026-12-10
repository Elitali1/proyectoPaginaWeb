/*
 * Botón "volver arriba": aparece al bajar un poco y lleva de nuevo al inicio de la página.
 * Respeta "reducir movimiento": si la persona lo pidió, el desplazamiento es directo, sin animación.
 */
document.addEventListener('DOMContentLoaded', () => {
  const boton = document.getElementById('volver-arriba');
  if (!boton) return;

  const DISTANCIA_PARA_MOSTRAR = 480;

  function actualizar() {
    boton.hidden = window.scrollY < DISTANCIA_PARA_MOSTRAR;
  }

  window.addEventListener('scroll', actualizar, { passive: true });
  actualizar();

  boton.addEventListener('click', () => {
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: sinMovimiento ? 'auto' : 'smooth' });
    // El foco vuelve al contenido para que el teclado siga desde arriba.
    const contenido = document.getElementById('contenido-principal');
    if (contenido) contenido.focus({ preventScroll: true });
  });
});
