// Static fallback when WebGL2 is unavailable or the context cannot be created.
import { PROJECT, UNITS, CONTACTS, LEGAL, LISTINO, formatPrice } from '../data/project.js';
import { logoLockup } from './logo.js';

/** showFallback(container, { reason } = {}) → HTMLElement. Shows the real listino + contacts without 3D. */
export function showFallback(container, { reason } = {}) {
  const el = document.createElement('section');
  el.className = 'foro-fallback';
  el.setAttribute('role', 'main');
  el.innerHTML = `<div>
    ${logoLockup({ size: 44 })}
    <h1 class="display">${PROJECT.claim}</h1>
    <p>${PROJECT.claimSub}. ${PROJECT.urgency}.</p>
    <p>L’esperienza 3D richiede WebGL 2, che su questo dispositivo o browser non è disponibile${reason ? ` (${reason})` : ''}. Qui sotto trovi il listino e i contatti.</p>
    <ul>${UNITS.map((u) => `<li><span>${u.name} · ${LISTINO.availableLabel(u.available)}</span><span>${LISTINO.priceLabel} ${formatPrice(u.priceFrom)}</span></li>`).join('')}</ul>
    <p><a class="pill pill--solid" href="${CONTACTS.salesPhoneHref}">${CONTACTS.salesPhone}</a> &nbsp; <a class="pill pill--ghost" href="${CONTACTS.emailHref}">${CONTACTS.email}</a></p>
    <p style="font-size:11px">${LEGAL.lines.join(' ')} ${LEGAL.concept}</p>
  </div>`;
  container.appendChild(el);
  return el;
}
