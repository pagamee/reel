// Original logo in the spirit of the brand: a bundle of vertical lines (trunks) with a leaf.

/** logoMark({ size = 40, color = 'currentColor' }) → SVG string (the mark only). */
export function logoMark({ size = 40, color = 'currentColor' } = {}) {
  const lines = [
    [8, 14, 38],
    [13, 8, 38],
    [18, 11, 38],
    [23, 5, 38],
    [28, 12, 38],
    [33, 9, 38],
  ]
    .map(([x, y1, y2]) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"/>`)
    .join('');
  return `<svg class="foro-logo-mark" width="${size}" height="${size}" viewBox="0 0 44 44" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${lines}<path d="M23 5c5-4 11-3 13 0-2 4-8 6-13 0z" fill="${color}" stroke="none"/></svg>`;
}

/** logoLockup({ size, color, tagline = true }) → HTML string: mark + "FO.RO LIVING" + "foresta romana". */
export function logoLockup({ size = 34, color = 'currentColor', tagline = true } = {}) {
  return `<span class="foro-logo" role="img" aria-label="Fo.Ro Living – foresta romana">${logoMark({ size, color })}<span class="foro-logo-text"><span class="foro-logo-name">FO.RO LIVING</span>${tagline ? '<span class="foro-logo-tag">foresta romana</span>' : ''}</span></span>`;
}
