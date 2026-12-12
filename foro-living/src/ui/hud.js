// DOM HUD.
// FOUNDATION PLACEHOLDER with the final entry point: wordmark, 3 tabs, CTA, loader/intro, listino,
// services list, arrivo strip, hotspots, room chrome, a minimal contact dialog. The UI engineer
// replaces the markup/styling (preview cards, mini plans, booking form, "Il progetto" overlay).
import './fonts.js';
import './styles.css';
import { on, emit, getState, setState } from '../core/state.js';
import { PROJECT, NAV, UNITS, TYPOLOGIES, LISTINO, SERVICES, ARRIVO, CONTACTS, LEGAL, BOOKING, MOODS, ROOM_UI, getUnitInfo, getService, formatPrice } from '../data/project.js';
import { getSpace } from '../data/layouts.js';
import { logoLockup } from './logo.js';

const h = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};

/**
 * createUI(ctx) → ui                      ctx = { container (#ui), app? }
 *  ui.setProgress(p, label?)       loader progress 0..1 (also driven by bus 'loader:progress')
 *  ui.ready()                      loader finished: shows the "Entra" CTA (bus 'loader:done')
 *  ui.root                         HTMLElement
 *  ui.dispose()
 * Talks to the app only through the bus: emits 'nav:go' ({ mode, unitId?, roomId? }), 'nav:back',
 * 'hotspot:click' ({ id, kind }), 'booking:open'; sets state.hoverUnit / state.mood;
 * listens to 'change:mode', 'hotspots', 'heading', 'loader:*', 'booking:*'.
 */
export function createUI({ container }) {
  const root = container;
  root.innerHTML = '';

  // top bar
  const top = h(`<header class="hud-top">
    <a class="hud-brand" href="./" aria-label="${PROJECT.fullName}">${logoLockup({ size: 34 })}</a>
    <nav class="hud-tabs glass" role="tablist" aria-label="Sezioni">${NAV.tabs.map((t) => `<button class="hud-tab" role="tab" data-mode="${t.id}" aria-selected="false">${t.label}</button>`).join('')}</nav>
    <div class="hud-actions"><button class="pill pill--solid" data-act="booking">${NAV.cta}</button></div>
  </header>`);

  // listino
  const panelRes = h(`<aside class="hud-panel glass" data-panel="exterior" aria-label="${LISTINO.title}">
    <div class="label">${LISTINO.eyebrow}</div><h2 class="display">${LISTINO.title}</h2>
    ${TYPOLOGIES.map(
      (t) => `<div class="label hud-group">${t.label}</div>${t.unitIds
        .map((id) => {
          const u = getUnitInfo(id);
          return `<button class="hud-row" data-unit="${u.id}"><b>${u.name}</b><span class="price">${formatPrice(u.priceFrom)}</span><span>${u.summary}</span><span>${LISTINO.availableLabel(u.available)}</span></button>`;
        })
        .join('')}`
    ).join('')}
    <p class="hud-note">${LISTINO.priceLabel} · ${LISTINO.stagingNote}. ${LEGAL.lines[0]}</p>
  </aside>`);

  const panelSrv = h(`<aside class="hud-panel glass" data-panel="servizi" aria-label="Servizi">
    <div class="label">7 servizi condominiali</div><h2 class="display">L’esclusività senza paragoni</h2>
    ${SERVICES.map((s) => `<button class="hud-row" data-service="${s.spaceId}"><b>${s.name}</b><span></span><span>${s.title}</span><span></span></button>`).join('')}
  </aside>`);

  const panelArr = h(`<aside class="hud-panel glass" data-panel="arrivo" aria-label="${ARRIVO.title}">
    <div class="label">${ARRIVO.subtitle}</div><h2 class="display">${ARRIVO.title}</h2>
    ${ARRIVO.stops.map((s) => `<button class="hud-row" data-stop="${s.id}" ${s.spaceId ? `data-service="${s.spaceId}"` : ''}><b>${s.name}</b><span></span><span>${s.note}</span><span></span></button>`).join('')}
  </aside>`);

  const hotspots = h('<div class="hud-hotspots"></div>');

  const room = h(`<div class="hud-room" hidden>
    <div class="hud-compass glass" aria-label="${ROOM_UI.compass}"><i></i><b>0°</b></div>
    <button class="hud-close glass" aria-label="${ROOM_UI.close}">✕</button>
    <div class="hud-roominfo glass"><div class="label" data-k="unit"></div><h3 class="display" data-k="name"></h3><p data-k="sub"></p>
      <div class="hud-chips" data-k="chips"></div>
      <div class="hud-chips" data-k="moods">${MOODS.map((m) => `<button class="chip" data-mood="${m.id}">${m.name}</button>`).join('')}</div>
    </div>
  </div>`);

  const intro = h(`<section class="hud-intro">
    <div class="label">${PROJECT.address.full}</div>
    <h1 class="display">${PROJECT.claim}</h1>
    <p>${PROJECT.claimSub} · ${PROJECT.urgency}</p>
    <div class="hud-loader" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <button class="pill pill--solid" data-act="enter" hidden>${NAV.enter}</button>
  </section>`);

  const legal = h(`<div class="hud-legal">${LEGAL.concept}</div>`);
  const modal = h(`<div class="hud-modal" hidden role="dialog" aria-modal="true" aria-label="${BOOKING.title}"><div class="glass">
    <div class="label">${NAV.ctaAlt}</div><h2 class="display">${BOOKING.title}</h2>
    <p>${BOOKING.intro}</p><p><a href="${CONTACTS.salesPhoneHref}">${CONTACTS.salesPhone}</a> · <a href="${CONTACTS.emailHref}">${CONTACTS.email}</a><br>${CONTACTS.address}</p>
    <button class="pill pill--ghost" data-act="close-modal">${ROOM_UI.close}</button></div></div>`);

  root.append(top, panelRes, panelSrv, panelArr, hotspots, room, intro, legal, modal);
  const panels = [panelRes, panelSrv, panelArr];
  const offs = [];
  const pool = [];

  function syncMode(mode) {
    for (const t of top.querySelectorAll('.hud-tab')) t.setAttribute('aria-selected', String(t.dataset.mode === mode));
    for (const p of panels) p.hidden = p.dataset.panel !== mode;
    intro.hidden = mode !== 'intro';
    top.hidden = mode === 'intro';
    room.hidden = !(mode === 'room' || mode === 'unit');
    room.querySelector('.hud-compass').hidden = mode !== 'room';
    if (mode === 'unit' || mode === 'room') syncRoom();
  }

  function syncRoom() {
    const s = getState();
    const space = getSpace(s.unitId);
    const info = getUnitInfo(s.unitId) || getService(s.unitId);
    const r = space?.rooms.find((x) => x.id === s.roomId);
    room.querySelector('[data-k=unit]').textContent = info ? info.name : space?.name || '';
    room.querySelector('[data-k=name]').textContent = r ? r.name : info?.name || space?.name || '';
    room.querySelector('[data-k=sub]').textContent = r ? r.subtitle || '' : info?.summary || info?.title || '';
    room.querySelector('[data-k=chips]').innerHTML = (space?.rooms || [])
      .map((x, i) => `<button class="chip" data-room="${x.id}" aria-current="${x.id === s.roomId}">${i + 1} · ${x.name}</button>`)
      .join('');
    for (const b of room.querySelectorAll('[data-mood]')) b.setAttribute('aria-current', String(b.dataset.mood === s.mood));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) emit('nav:go', { mode: b.dataset.mode });
    else if (b.dataset.unit) emit('nav:go', { mode: 'unit', unitId: b.dataset.unit });
    else if (b.dataset.service) emit('nav:go', { mode: 'unit', unitId: b.dataset.service });
    else if (b.dataset.room) emit('nav:go', { mode: 'room', unitId: getState().unitId, roomId: b.dataset.room });
    else if (b.dataset.hotspot) emit('hotspot:click', { id: b.dataset.hotspot, kind: b.dataset.kind });
    else if (b.dataset.mood) setState({ mood: b.dataset.mood });
    else if (b.dataset.act === 'enter') emit('nav:go', { mode: 'exterior' });
    else if (b.dataset.act === 'booking') emit('booking:open', { unitId: getState().unitId });
    else if (b.dataset.act === 'close-modal') emit('booking:close');
    else if (b.classList.contains('hud-close')) emit('nav:back');
  });
  for (const ev of ['pointerover', 'focusin']) {
    panelRes.addEventListener(ev, (e) => {
      const b = e.target.closest('[data-unit]');
      if (b) setState({ hoverUnit: b.dataset.unit });
    });
  }
  for (const ev of ['pointerleave', 'focusout']) panelRes.addEventListener(ev, () => setState({ hoverUnit: null }));
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    if (!modal.hidden) emit('booking:close');
    else if (['room', 'unit'].includes(getState().mode)) emit('nav:back');
  };
  window.addEventListener('keydown', onKey);

  offs.push(
    on('change:mode', syncMode),
    on('change:roomId', syncRoom),
    on('change:unitId', syncRoom),
    on('change:mood', syncRoom),
    on('heading', ({ deg }) => {
      const c = room.querySelector('.hud-compass');
      c.querySelector('b').textContent = `${deg}°`;
      c.querySelector('i').style.setProperty('--deg', `${deg}deg`);
    }),
    on('hotspots', (list) => {
      while (pool.length < list.length) {
        const b = document.createElement('button');
        b.className = 'hotspot';
        hotspots.appendChild(b);
        pool.push(b);
      }
      pool.forEach((b, i) => {
        const d = list[i];
        if (!d || !d.visible) {
          b.hidden = true;
          return;
        }
        b.hidden = false;
        if (b.dataset.hotspot !== d.id) {
          b.dataset.hotspot = d.id;
          b.dataset.kind = d.kind;
          b.dataset.name = d.name;
          b.textContent = d.index;
          b.setAttribute('aria-label', `${d.index}. ${d.name}`);
        }
        b.style.transform = `translate(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px)`;
      });
    }),
    on('loader:progress', ({ p }) => ui.setProgress(p)),
    on('loader:done', () => ui.ready()),
    on('booking:open', () => {
      modal.hidden = false;
      setState({ panel: 'booking' });
      modal.querySelector('button').focus();
    }),
    on('booking:close', () => {
      modal.hidden = true;
      setState({ panel: null });
    })
  );

  const ui = {
    root,
    setProgress(p) {
      const bar = intro.querySelector('.hud-loader');
      bar.style.setProperty('--p', String(Math.max(0, Math.min(1, p))));
      bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    },
    ready() {
      ui.setProgress(1);
      intro.querySelector('.hud-loader').hidden = true;
      intro.querySelector('[data-act=enter]').hidden = false;
    },
    dispose() {
      offs.forEach((off) => off());
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    },
  };
  syncMode(getState().mode);
  return ui;
}
