document.addEventListener('DOMContentLoaded', () => {
  const boton = document.getElementById('btn-menu-movil');
  const menu = document.getElementById('menu-movil');

  if (!boton || !menu) return;

  boton.addEventListener('click', () => {
    const abierto = menu.classList.toggle('abierto');
    boton.classList.toggle('activo', abierto);
    boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  });

  // Si tocás un link del menú, se cierra solo (mejor experiencia en mobile)
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menu.classList.remove('abierto');
      boton.classList.remove('activo');
      boton.setAttribute('aria-expanded', 'false');
    });
  });

  // Submenú "Más": en celular va siempre abierto dentro del menú hamburguesa; en escritorio es un
  // desplegable que se cierra al tocar afuera o con Escape (el <details> nativo no lo hace solo)
  const mas = document.querySelector('.nav-mas');
  if (mas) {
    const celular = window.matchMedia('(max-width: 800px)');
    const acomodar = () => { if (celular.matches) mas.setAttribute('open', ''); else if (!mas.classList.contains('activo')) mas.removeAttribute('open'); };
    acomodar();
    celular.addEventListener('change', acomodar);
    document.addEventListener('click', (evento) => {
      if (!celular.matches && !mas.contains(evento.target)) mas.removeAttribute('open');
    });
    mas.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !celular.matches) {
        mas.removeAttribute('open');
        mas.querySelector('summary').focus();
      }
    });
  }
});
