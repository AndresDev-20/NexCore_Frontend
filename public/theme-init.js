// Aplica el tema antes de pintar la página para evitar un destello de color.
// Va en un archivo propio (no en línea) para que la política de seguridad
// (Content-Security-Policy: script-src 'self') lo permita.
(function () {
  var preference = 'system';
  try {
    preference = localStorage.getItem('nexcore-theme') || 'system';
  } catch (e) {}
  var dark =
    preference === 'dark' ||
    (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
