/* Applies the saved (or system-preferred) theme before the page first paints,
   so there is no flash of the wrong theme. Loaded without `defer` on purpose. */
(function () {
  var stored = null;
  try { stored = localStorage.getItem('theme'); } catch (e) { /* private mode etc. */ }
  var theme = stored === 'dark' || stored === 'light'
    ? stored
    : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
})();
