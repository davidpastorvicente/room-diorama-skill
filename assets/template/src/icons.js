export const ICONS = {
  rotL: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  rotR: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  home: '<path d="M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5"/>',
  sofa: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/><path d="M5 17v2M19 17v2"/>',
  clear: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  partly: '<path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M17.7 6.3l1.4-1.4"/><path d="M15.9 9.2A4 4 0 0 0 8.1 11"/><path d="M17 20H9a4.5 4.5 0 1 1 1.2-8.8A5 5 0 0 1 19.5 13 3.5 3.5 0 0 1 17 20z"/>',
  cloudy: '<path d="M17.5 19H8a5.5 5.5 0 1 1 1.4-10.8A6 6 0 0 1 20.8 11 4 4 0 0 1 17.5 19z"/>',
  rain: '<path d="M17.5 15H8a5.5 5.5 0 1 1 1.4-10.8A6 6 0 0 1 20.8 7 4 4 0 0 1 17.5 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<path d="M17.5 14H8a5.5 5.5 0 1 1 1.4-10.8A6 6 0 0 1 20.8 6 4 4 0 0 1 17.5 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 22h.01M14 22h.01"/>',
  storm: '<path d="M17.5 15H8a5.5 5.5 0 1 1 1.4-10.8A6 6 0 0 1 20.8 7 4 4 0 0 1 17.5 15z"/><path d="M13 13l-3 5h4l-3 5"/>',
  fog: '<path d="M4 9h16M3 13h18M5 17h14M8 21h8"/>',
};

export const icon = (name, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
