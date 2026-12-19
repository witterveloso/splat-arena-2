// Desenhos vetoriais na mesma grade de 24 unidades.
const paths = {
  play: '<path fill="currentColor" d="M5 3v18l16-9z"/>',
  pause: '<path stroke-width="5" d="M7 5v14M17 5v14"/>',
  map: '<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15"/>',
  mask: '<path d="M2 7q0-4 10-4t10 4l-1 8-5 6H8l-5-6zM2 7q10-2 20 0m-19 5 4 1 5-3 5 3 4-1M9 16l1 2m5-2-1 2"/>',
  level: '<path fill="currentColor" stroke="none" d="M2 21V14L7 12V21ZM9 21V9L14 7V21ZM16 21V4L21 2V21Z"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.3 2.65Q12 12.3 12 14m0 3h.01"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  shrink: '<path d="M9 3v6H3m18 0h-6V3M9 21v-6H3m18 0h-6v6"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  settings: '<path d="M10 2h4l.7 2.5 2 .9 2.2-1.1 2.8 3-1.3 2.3.6 1.6 1.6.8-.5 3-2.5.6-1.2 1.8.3 2-3.1 1.8-1.9-1.6h-3.4l-1.9 1.6-3.1-1.8.3-2-1.2-1.8-2.5-.6-.5-3 1.6-.8.6-1.6-1.3-2.3 2.8-3 2.2 1.1 2-.9z"/><circle cx="12" cy="12" r="3.4"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  target: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  camera: '<path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/>',
  reload: '<path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/>',
  rotate: '<path d="M7 15l3 3-3 3m3-3a10 6 0 1 1 6 0"/>',
  ammo: '<circle cx="8" cy="16" r="4"/><circle cx="16" cy="16" r="4"/><circle cx="12" cy="8.5" r="4"/>',
};
export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
