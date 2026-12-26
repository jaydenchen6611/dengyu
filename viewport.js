'use strict';
// Keep the dialog inside the visible part of the page while the keyboard is up.
// Never shrink the canvas to keyboard height or disable browser zoom on forms.
(() => {
  const viewport = window.visualViewport;
  const shade = document.getElementById('shade');
  const sheet = document.getElementById('sheet');
  if (!viewport) return;
  let frame = 0;
  function fit() {
    frame = 0;
    if (shade.hidden) return;
    const normal = Math.abs(viewport.scale - 1) < .02;
    shade.style.top = normal ? Math.max(0, viewport.offsetTop) + 'px' : '';
    shade.style.height = normal ? viewport.height + 'px' : '';
    const typing = normal && viewport.height < document.documentElement.clientHeight - 75;
    shade.classList.toggle('keyboard', typing);
    const input = document.activeElement;
    if (!typing || !input?.matches('#sheet input[type=text]')) return;
    const field = input.getBoundingClientRect();
    const box = sheet.getBoundingClientRect();
    const top = box.top + 6;
    const bottom = box.bottom - 8;
    if (field.top < top) sheet.scrollTop += field.top - top;
    else if (field.bottom > bottom) sheet.scrollTop += field.bottom - bottom;
  }
  function schedule() {
    if (!frame && !shade.hidden) frame = requestAnimationFrame(fit);
  }
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  window.addEventListener('pageshow', schedule);
  sheet.addEventListener('focusin', schedule);
  window.fitLanternSheet = fit;
})();
