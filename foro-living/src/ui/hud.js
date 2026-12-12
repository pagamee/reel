// DOM HUD in the language of the reference experience: pill navigation, glass side panel with the
// listino (mini plans drawn from the real layouts), unit sheet with numbered plan, rounded room
// viewer with compass, thumbnail strip for the arrival views, time-of-day / quality tools and the
// booking dialog. Talks to the app only through the bus.
import './fonts.js';
import './styles.css';
import { on, emit, getState, setState } from '../core/state.js';
import { PROJECT, NAV, UNITS, TYPOLOGIES, LISTINO, SERVICES, SECTIONS, ARRIVO, LOCATION, CONTACTS, LEGAL, BOOKING, MOODS, MOOD_NOTE, ROOM_UI, getUnitInfo, getService, formatPrice } from '../data/project.js';
import { getSpace, planView, OPEN_AIR_TYPES } from '../data/layouts.js';
import { logoLockup } from './logo.js';
import { createProgetto } from './progetto.js';

const h = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ico = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON = {
  back: ico('<path d="M14.5 5.5L8 12l6.5 6.5"/>'),
  enter: ico('<path d="M5 12h13M12.5 6.5L18 12l-5.5 5.5"/>'),
  close: ico('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  sun: ico('<circle cx="12" cy="12" r="3.6"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/>'),
  dusk: ico('<path d="M3.5 16.5h17M7 20h10M7.5 16.5a4.5 4.5 0 019 0M12 6v2.6M5.2 9.8l1.8 1.8M18.8 9.8L17 11.6"/>'),
  moon: ico('<path d="M19.5 14.2A7.8 7.8 0 019.8 4.5a7.3 7.3 0 109.7 9.7z"/>'),
  sliders: ico('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  door: ico('<path d="M7 20V5.5L15 4v16M4.5 20h15M12.4 12.3v.1"/>'),
  expand: ico('<path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15"/>'),
  play: ico('<path d="M8.5 6v12l9.5-6z"/>'),
};
const TIMES = [
  { id: 'giorno', label: 'Giorno', icon: ICON.sun },
  { id: 'tramonto', label: 'Tramonto', icon: ICON.dusk },
  { id: 'sera', label: 'Sera', icon: ICON.moon },
];
const QUALITIES = [
  { id: 'low', label: 'Essenziale', note: 'per dispositivi meno recenti' },
  { id: 'medium', label: 'Bilanciata', note: 'consigliata' },
  { id: 'high', label: 'Alta', note: 'massimo dettaglio' },
];
const TAB_IDS = NAV.tabs.map((t) => t.id);
const OPEN_AIR = new Set(OPEN_AIR_TYPES);
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Mini plan of a space drawn from its layout; `landscape` lays a deep plan on its side to use the width. */
function planSvg(spaceId, { numbered = false, landscape = false } = {}) {
  const v = planView(spaceId);
  if (!v) return '';
  const turn = landscape && v.bounds.depth > v.bounds.width * 1.15;
  const tp = turn ? ([x, z]) => [z, -x] : (p) => p;
  const b = turn ? { minX: v.bounds.minZ, minZ: -v.bounds.maxX, width: v.bounds.depth, depth: v.bounds.width } : v.bounds;
  const k = Math.max(b.width, b.depth) / 15; // number size follows the size of the plan
  const pad = numbered ? 0.6 * k : 0.4;
  const pts = (poly) => poly.map((p) => tp(p).map((n) => n.toFixed(2)).join(',')).join(' ');
  const rooms = v.rooms.map((r, i) => `<polygon class="plan-room${OPEN_AIR.has(r.type) ? ' plan-room--out' : ''}" data-room="${r.id}" points="${pts(r.poly)}"><title>${i + 1}. ${esc(r.name)}</title></polygon>`).join('');
  const green = v.rooms.flatMap((r) => r.planters).map((p) => `<polygon class="plan-green" points="${pts(p)}"/>`).join('');
  const nums = numbered
    ? v.rooms.map((r, i) => `<g class="plan-num" data-room="${r.id}" transform="translate(${tp(r.hotspot).map((n) => n.toFixed(2)).join(' ')}) scale(${k.toFixed(3)})"><circle r="0.5"/><text y="0.21">${i + 1}</text></g>`).join('')
    : '';
  return `<svg class="plan" viewBox="${(b.minX - pad).toFixed(2)} ${(b.minZ - pad).toFixed(2)} ${(b.width + pad * 2).toFixed(2)} ${(b.depth + pad * 2).toFixed(2)}" aria-hidden="true">${rooms}${green}${nums}</svg>`;
}

// drawn "thumbnails" of the arrival stops (no photographs in this concept)
const THUMB = {
  piazza: `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="thA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3d58"/><stop offset=".62" stop-color="#c58d73"/><stop offset="1" stop-color="#ecc49c"/></linearGradient></defs><rect width="120" height="72" fill="url(#thA)"/><g fill="#6a4635"><rect x="33" y="16" width="19" height="50" rx="9.5"/><rect x="49" y="7" width="23" height="59" rx="11.5"/><rect x="69" y="21" width="19" height="45" rx="9.5"/></g><g stroke="#f0cfae" stroke-opacity=".42" stroke-width=".7"><path d="M34 26h17M34 34h17M34 42h17M34 50h17M50 17h21M50 25h21M50 33h21M50 41h21M50 49h21M70 30h17M70 38h17M70 46h17"/></g><g fill="#2c4733"><circle cx="20" cy="58" r="10"/><circle cx="100" cy="57" r="11"/><circle cx="61" cy="63" r="6"/></g><rect y="64" width="120" height="8" fill="#231d1a"/></svg>`,
  lobby: `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="thB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9d6b8"/><stop offset="1" stop-color="#b98f68"/></linearGradient></defs><rect width="120" height="72" fill="#2a211b"/><rect x="8" y="8" width="104" height="42" fill="url(#thB)"/><g stroke="#2a211b" stroke-opacity=".55" stroke-width="1"><path d="M34 8v42M60 8v42M86 8v42"/></g><rect y="50" width="120" height="22" fill="#cdbba2"/><rect x="38" y="40" width="44" height="16" rx="3" fill="#7a5a40"/><rect x="38" y="54" width="44" height="2" fill="#ffe2b0"/><g fill="#ffe9c4"><circle cx="46" cy="20" r="2.4"/><circle cx="60" cy="16" r="2.4"/><circle cx="74" cy="20" r="2.4"/></g><g stroke="#ffe9c4" stroke-opacity=".6" stroke-width=".5"><path d="M46 8v10M60 8v6M74 8v10"/></g></svg>`,
  rooftop: `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="thC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a6a"/><stop offset=".7" stop-color="#e09a74"/><stop offset="1" stop-color="#f3cf9e"/></linearGradient></defs><rect width="120" height="72" fill="url(#thC)"/><circle cx="88" cy="44" r="7" fill="#ffe4b8"/><rect y="50" width="120" height="22" fill="#6b5546"/><g stroke="#2b221d" stroke-width="1.6"><path d="M22 50V24M58 50V24M18 24h46M22 30h36"/></g><rect x="27" y="42" width="26" height="8" rx="2" fill="#e8dccb"/><g fill="#2c4733"><circle cx="76" cy="47" r="6"/><circle cx="104" cy="46" r="8"/><circle cx="8" cy="47" r="7"/></g></svg>`,
  contesto: `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice"><rect width="120" height="72" fill="#27332b"/><g fill="#34513c"><path d="M0 44c18-10 30 6 46-2s20-22 40-18 22 16 34 12v36H0z"/></g><g stroke="#d9cdb8" stroke-opacity=".5" stroke-width="1.4" fill="none"><path d="M-4 20c30 4 52 18 70 30s38 16 58 14M30-4c6 22 14 40 24 78M-4 56c30-10 70-8 128-22"/></g><g transform="translate(62 30)"><path d="M0 12c-6-8-8-11-8-15a8 8 0 0116 0c0 4-2 7-8 15z" fill="#e7a98c"/><circle cy="-3" r="2.8" fill="#27332b"/></g></svg>`,
};

/**
 * createUI(ctx) → ui                      ctx = { container (#ui) }
 *  ui.setProgress(p, label?)       loader progress 0..1 (also driven by bus 'loader:progress')
 *  ui.ready()                      loader finished: shows the "Entra" CTA (bus 'loader:done')
 *  ui.root, ui.progetto, ui.dispose()
 * Emits 'nav:go' ({ mode, unitId?, roomId?, shot? }), 'nav:back', 'hotspot:click' ({ id, kind }),
 * 'booking:open|close', 'progetto:open', 'time:request' ({ time }), 'quality:request' ({ level }),
 * 'ui:inset' ({ left, bottom } px of the canvas covered by a docked panel); sets state.hoverUnit /
 * state.mood; listens to 'change*', 'hotspots', 'heading', 'loader:*', 'booking:*', 'context:*'.
 */
export function createUI({ container }) {
  const root = container;
  root.innerHTML = '';
  const total = UNITS.reduce((n, u) => n + u.available, 0);
  const moodButtons = () =>
    MOODS.map((m) => `<button class="mood" data-mood="${m.id}" aria-pressed="false" title="${esc(m.description)}"><span class="mood-sw">${m.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${esc(m.name)}</button>`).join('');
  const grab = '<button class="grab" data-act="sheet-toggle" aria-label="Espandi o riduci il pannello"><i></i></button>';

  const top = h(`<header class="hud-top">
    <button class="hud-brand" data-act="home" aria-label="${esc(PROJECT.fullName)}">${logoLockup({ size: 34 })}</button>
    <nav class="hud-tabs glass" aria-label="Sezioni">${NAV.tabs.map((t) => `<button class="hud-tab" data-mode="${t.id}">${esc(t.label)}</button>`).join('')}</nav>
    <div class="hud-actions"><button class="pill pill--ghost" data-act="progetto">${esc(NAV.progetto)}</button><button class="pill pill--solid" data-act="booking">${esc(NAV.cta)}</button></div>
  </header>`);

  const unitCard = (u) => `<button class="card" data-unit="${u.id}" data-typology="${u.typology}">
    <span class="card-plan">${planSvg(u.id)}</span>
    <span class="card-body">
      <span class="card-top"><b>${esc(u.name)}</b><span class="card-code">${esc(u.code)}</span></span>
      <span class="card-sum">${esc(u.summary)}</span>
      <span class="card-foot"><span class="card-price"><small>${esc(LISTINO.priceLabel)}</small>${formatPrice(u.priceFrom)}</span><span class="card-av">${esc(LISTINO.availableLabel(u.available))}</span></span>
    </span></button>`;
  const panelRes = h(`<aside class="hud-panel glass" data-panel="exterior" aria-label="${esc(LISTINO.title)}">${grab}
    <header class="panel-head">
      <div class="label">${esc(LISTINO.eyebrow)}</div>
      <h2 class="display">${esc(LISTINO.title)}</h2>
      <div class="seg" role="group" aria-label="Tipologia">
        <button class="seg-b" data-filter="all" aria-pressed="true">Tutte<i>${total}</i></button>
        ${TYPOLOGIES.map((t) => `<button class="seg-b" data-filter="${t.id}" aria-pressed="false">${esc(t.label)}<i>${t.unitIds.reduce((n, id) => n + (getUnitInfo(id)?.available || 0), 0)}</i></button>`).join('')}
      </div>
    </header>
    <div class="panel-scroll">${UNITS.map(unitCard).join('')}<p class="hud-note">${esc(LISTINO.stagingNote)}. ${esc(LISTINO.disclaimer)}</p></div>
  </aside>`);

  const panelSrv = h(`<aside class="hud-panel glass" data-panel="servizi" aria-label="${esc(SECTIONS.servizi.label)}">${grab}
    <header class="panel-head">
      <div class="label">${SERVICES.length} servizi per i residenti</div>
      <h2 class="display">${esc(SECTIONS.servizi.title)}</h2>
      <p class="panel-intro">${esc(SECTIONS.servizi.payoff)}</p>
    </header>
    <div class="panel-scroll">${SERVICES.map(
      (s, i) => `<button class="srv" data-service="${s.spaceId}"><span class="srv-n">${String(i + 1).padStart(2, '0')}</span><span class="srv-body"><b>${esc(s.name)}${s.where === 'chioma' ? '<i>Rooftop</i>' : ''}</b><em>${esc(s.title)}</em><span>${esc(s.body)}</span></span><span class="srv-go">${ICON.enter}</span></button>`
    ).join('')}<p class="hud-note">Allestimento e collocazione degli spazi comuni sono indicativi.</p></div>
  </aside>`);

  const caption = h(`<div class="hud-caption" hidden><div class="label">${esc(ARRIVO.subtitle)}</div><h2 class="display">${esc(ARRIVO.title)}</h2><p>${esc(PROJECT.address.full)}</p></div>`);
  const strip = h(`<nav class="hud-strip" aria-label="${esc(ARRIVO.title)}" hidden>${ARRIVO.stops.map(
    (s, i) => `<button class="thumb" data-stop="${s.id}" aria-pressed="${i === 0}"><span class="thumb-art">${THUMB[s.id] || ''}</span><span class="thumb-txt"><b>${esc(s.name)}</b><span>${esc(s.note)}</span></span></button>`
  ).join('')}</nav>`);
  const context = h(`<aside class="hud-context glass" hidden aria-label="${esc(LOCATION.title)}">
    <div class="label">${esc(cap(PROJECT.address.district))}</div><h2 class="display">${esc(LOCATION.title)}</h2>
    <p class="panel-intro">${esc(PROJECT.address.context)}</p>
    <ul class="ctx-list">${LOCATION.places.map((p) => `<li><span>${esc(p.name)}</span><b>${p.minutes} min<small>${esc(LOCATION.distanceLabel)}</small></b></li>`).join('')}</ul>
    <p class="hud-note">${esc(LOCATION.note)}</p>
  </aside>`);

  const sheet = h('<aside class="hud-panel hud-sheet glass" data-panel="unit" hidden></aside>');
  const hotspots = h('<div class="hud-hotspots"></div>');

  const room = h(`<div class="hud-room" hidden>
    <div class="room-frame"></div>
    <div class="room-title glass"><div class="label" data-k="unit"></div><h3 class="display" data-k="name"></h3><p data-k="sub"></p></div>
    <div class="room-top">
      <button class="pill pill--solid room-cta" data-act="booking">${esc(NAV.cta)}</button>
      <div class="room-compass glass" role="img" aria-label="${esc(ROOM_UI.compass)}"><div class="dial"><span>N</span><span>E</span><span>S</span><span>O</span></div><b>N</b></div>
      <button class="round glass" data-act="back" aria-label="${esc(ROOM_UI.backToPlan)}" title="${esc(ROOM_UI.backToPlan)}">${ICON.close}</button>
    </div>
    <div class="room-moods glass" role="group" aria-label="${esc(ROOM_UI.finishes)}">${moodButtons()}</div>
    <div class="room-chips glass" data-k="chips"></div>
    <div class="room-hint glass" hidden></div>
  </div>`);

  const tools = h(`<div class="hud-tools" hidden>
    <div class="seg seg--icons glass" role="group" aria-label="Ora del giorno">${TIMES.map((t) => `<button class="seg-b" data-time="${t.id}" aria-pressed="false" aria-label="${t.label}" title="${t.label}">${t.icon}</button>`).join('')}</div>
    <div class="tools-menu">
      <button class="round glass" data-act="settings" aria-expanded="false" aria-label="Impostazioni grafiche" title="Impostazioni grafiche">${ICON.sliders}</button>
      <div class="pop glass" hidden><div class="label">Qualità grafica</div>${QUALITIES.map((q) => `<button class="pop-b" data-quality="${q.id}" aria-pressed="false"><b>${q.label}</b><small>${q.note}</small></button>`).join('')}<button class="pop-b pop-b--line" data-act="tour"><b data-k="tour-label">Tour guidato</b>${ICON.play}</button><button class="pop-b" data-act="fullscreen"><b>Schermo intero</b>${ICON.expand}</button></div>
    </div>
  </div>`);

  const intro = h(`<section class="hud-intro">
    <div class="intro-brand">${logoLockup({ size: 42 })}</div>
    <div class="intro-body">
      <div class="label">${esc(PROJECT.address.full)}</div>
      <h1 class="display">${esc(PROJECT.claim)}</h1>
      <p class="intro-sub">${esc(PROJECT.claimSub)}</p>
      <p class="intro-facts"><span>Mario Cucinella Architects</span><span>Classe energetica ${esc(PROJECT.energyClass)}</span><span>${esc(LISTINO.eyebrow)}</span></p>
      <div class="intro-load"><div class="hud-loader" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Caricamento"><i></i></div><span data-k="label">Preparazione della scena</span></div>
      <div class="intro-cta" hidden><button class="pill pill--solid pill--lg" data-act="enter">${esc(NAV.enter)}${ICON.enter}</button><button class="pill pill--ghost pill--lg" data-act="tour">${ICON.play}Tour guidato</button><button class="pill pill--ghost pill--lg" data-act="progetto">${esc(NAV.progetto)}</button></div>
    </div>
    <p class="intro-legal">${esc(LEGAL.concept)} ${esc(LEGAL.lines[0])}</p>
  </section>`);

  const legal = h(`<div class="hud-legal" hidden>${esc(LEGAL.concept)}</div>`);
  const toast = h('<div class="hud-toast glass" role="status" hidden></div>');

  const fld = (name, label, type, attrs = '') => `<label class="fld"><span>${esc(label)}</span><input name="${name}" type="${type}" ${attrs}><em data-err="${name}"></em></label>`;
  const modal = h(`<div class="hud-modal" hidden role="dialog" aria-modal="true" aria-labelledby="bk-title"><div class="modal-card glass">
    <button class="round modal-x" data-act="close-modal" aria-label="${esc(ROOM_UI.close)}">${ICON.close}</button>
    <div class="modal-side">
      <div class="label">${esc(NAV.ctaAlt)}</div><h2 class="display" id="bk-title">${esc(BOOKING.title)}</h2><p>${esc(BOOKING.intro)}</p>
      <ul class="modal-contacts">
        <li><span class="label">Vendite</span><a href="${CONTACTS.salesPhoneHref}">${esc(CONTACTS.salesPhone)}</a></li>
        <li><span class="label">Email</span><a href="${CONTACTS.emailHref}">${esc(CONTACTS.email)}</a></li>
        <li><span class="label">Indirizzo</span><span>${esc(CONTACTS.address)}</span></li>
      </ul>
      <p class="hud-note">${esc(BOOKING.demoNote)}</p>
    </div>
    <form class="modal-form" novalidate>
      ${fld('name', BOOKING.fields.name, 'text', 'autocomplete="name" required')}
      <div class="fld-row">${fld('email', BOOKING.fields.email, 'email', 'autocomplete="email" required')}${fld('phone', BOOKING.fields.phone, 'tel', 'autocomplete="tel" required')}</div>
      <label class="fld"><span>${esc(BOOKING.fields.unit)}</span><select name="unit"><option value="">${esc(BOOKING.fields.unitAny)}</option>${UNITS.map((u) => `<option value="${u.id}">${esc(u.name)} · ${esc(LISTINO.priceLabel)} ${formatPrice(u.priceFrom)}</option>`).join('')}</select></label>
      <label class="fld"><span>${esc(BOOKING.fields.message)}</span><textarea name="message" rows="3"></textarea></label>
      <label class="chk"><input name="privacy" type="checkbox" required><span>${esc(BOOKING.fields.privacy)}</span></label><em class="chk-err" data-err="privacy"></em>
      <button class="pill pill--solid pill--lg" type="submit">${esc(BOOKING.submit)}</button>
    </form>
    <div class="modal-done" hidden><div class="label">Demo</div><h3 class="display">${esc(BOOKING.successTitle)}</h3><p>${esc(BOOKING.successBody)}</p><button class="pill pill--solid" data-act="close-modal">${esc(ROOM_UI.close)}</button></div>
  </div></div>`);

  root.append(hotspots, room, caption, panelRes, panelSrv, sheet, strip, context, tools, legal, top, intro, toast, modal);
  const progetto = createProgetto({ container: root });
  const offs = [];
  const pool = [];
  const pop = tools.querySelector('.pop');
  const hint = room.querySelector('.room-hint');
  const chips = room.querySelector('[data-k=chips]');
  const compass = room.querySelector('.room-compass');
  const mobile = window.matchMedia('(max-width: 760px)');
  let lastTab = 'exterior';
  let stopId = ARRIVO.stops[0].id;
  let hotRoom = null;
  let opener = null;
  let hintTimer = null;
  let toastTimer = null;
  let sheetFor = null;

  // ── rendering ──────────────────────────────────────────────────────────────
  function renderSheet() {
    const s = getState();
    const space = s.unitId && getSpace(s.unitId);
    if (!space || sheetFor === s.unitId) return;
    sheetFor = s.unitId;
    const unit = getUnitInfo(s.unitId);
    const srv = unit ? null : getService(s.unitId);
    const backLabel = unit ? 'Tutte le residenze' : lastTab === 'arrivo' ? ARRIVO.title : 'Tutti i servizi';
    sheet.innerHTML = `${grab}
      <div class="panel-head">
        <button class="link-back" data-act="back">${ICON.back}<span>${esc(backLabel)}</span></button>
        <div class="label">${unit ? `${esc(cap(unit.typology))} · ${esc(unit.code)}` : `Servizio per i residenti${srv?.where === 'chioma' ? ' · Rooftop' : ''}`}</div>
        <h2 class="display">${esc(unit ? unit.name : srv?.name || space.name)}</h2>
        <p class="panel-intro">${esc(unit ? unit.summary : srv?.body || '')}</p>
      </div>
      <div class="panel-scroll">
        ${unit ? `<dl class="sheet-facts"><div><dt>${esc(LISTINO.priceLabel)}</dt><dd>${formatPrice(unit.priceFrom)}</dd></div><div><dt>Disponibilità</dt><dd>${esc(LISTINO.availableLabel(unit.available))}</dd></div></dl>` : srv ? `<p class="sheet-quote display">${esc(srv.title)}</p>` : ''}
        <div class="sheet-explore">
          <div class="sheet-plan">${planSvg(s.unitId, { numbered: true, landscape: true })}</div>
          <ol class="sheet-rooms">${space.rooms.map((r, i) => `<li><button data-room="${r.id}" title="${esc(r.subtitle || r.name)}"><i>${i + 1}</i><span>${esc(r.name)}</span></button></li>`).join('')}</ol>
        </div>
        <div class="sheet-moods"><span class="label">${esc(ROOM_UI.finishes)}</span><div class="mood-row">${moodButtons()}</div></div>
        <div class="sheet-cta"><button class="pill pill--solid" data-act="enter-space">${unit ? 'Entra nella residenza' : 'Entra nello spazio'}${ICON.enter}</button>${unit ? `<button class="pill pill--ghost" data-act="booking">${esc(NAV.cta)}</button>` : ''}</div>
        <p class="hud-note">${unit ? `${esc(LISTINO.stagingNote)}. Pianta ricostruita dalla planimetria pubblicata, arredo dimostrativo. ${esc(MOOD_NOTE)}` : 'Allestimento e collocazione dello spazio sono indicativi.'}</p>
      </div>`;
    syncPressed();
  }

  function renderRoom() {
    const s = getState();
    const space = s.unitId && getSpace(s.unitId);
    if (!space) return;
    const info = getUnitInfo(s.unitId) || getService(s.unitId);
    const r = space.rooms.find((x) => x.id === s.roomId) || space.rooms[0];
    room.querySelector('[data-k=unit]').textContent = info?.name || space.name || '';
    room.querySelector('[data-k=name]').textContent = r.name;
    room.querySelector('[data-k=sub]').textContent = r.subtitle || '';
    if (chips.dataset.space !== s.unitId) {
      chips.dataset.space = s.unitId;
      chips.innerHTML = space.rooms.map((x, i) => `<button class="chip" data-room="${x.id}"><i>${i + 1}</i>${esc(x.name)}</button>`).join('');
    }
    for (const c of chips.children) c.setAttribute('aria-current', String(c.dataset.room === r.id));
    const cur = chips.querySelector('[aria-current=true]');
    if (cur) chips.scrollTo({ left: cur.offsetLeft - (chips.clientWidth - cur.offsetWidth) / 2, behavior: 'smooth' });
  }

  function syncPressed() {
    const s = getState();
    for (const b of root.querySelectorAll('[data-mood]')) b.setAttribute('aria-pressed', String(b.dataset.mood === s.mood));
    for (const b of tools.querySelectorAll('[data-time]')) b.setAttribute('aria-pressed', String(b.dataset.time === s.time));
    for (const b of tools.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', String(b.dataset.quality === s.quality));
  }

  function showHint() {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    hint.textContent = coarse ? 'Trascina per guardarti intorno · tocca il pavimento o una porta per spostarti' : 'Trascina per guardarti intorno · WASD o frecce per camminare · clic sul pavimento per spostarti';
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => (hint.hidden = true), 9000);
  }

  function say(text, ms = 5000) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), ms);
  }

  /** Tells the app how much of the canvas is covered by a docked panel (it re-centres the subject). */
  function emitInset() {
    const s = getState();
    const panel = [panelRes, panelSrv, sheet].find((p) => !p.hidden);
    let left = 0;
    let bottom = 0;
    // phone: the subject is centred between the top bar and the bottom sheet
    if (panel && mobile.matches) bottom = Math.max(0, Math.round(panel.getBoundingClientRect().height + 12 - top.getBoundingClientRect().bottom));
    else if (panel && (s.mode === 'unit' || s.mode === 'servizi')) left = Math.round(panel.getBoundingClientRect().right);
    emit('ui:inset', { left, bottom });
  }

  function sync() {
    const s = getState();
    const m = s.mode;
    if (TAB_IDS.includes(m)) lastTab = m;
    root.dataset.mode = m;
    for (const t of top.querySelectorAll('.hud-tab')) {
      if (t.dataset.mode === lastTab && m !== 'intro') t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    }
    panelRes.hidden = m !== 'exterior';
    panelSrv.hidden = m !== 'servizi';
    caption.hidden = strip.hidden = m !== 'arrivo';
    if (m !== 'arrivo') stopId = ARRIVO.stops[0].id;
    for (const b of strip.children) b.setAttribute('aria-pressed', String(b.dataset.stop === stopId));
    context.hidden = !(m === 'arrivo' && stopId === 'contesto');
    sheet.hidden = m !== 'unit';
    if (m === 'unit') renderSheet();
    const wasRoom = !room.hidden;
    room.hidden = m !== 'room';
    if (m === 'room') {
      renderRoom();
      if (!wasRoom) showHint();
    } else hint.hidden = true;
    top.hidden = intro.classList.contains('is-on') && m === 'intro';
    tools.hidden = legal.hidden = m === 'intro';
    if (m !== 'intro' && !intro.hidden && !intro.classList.contains('is-out')) {
      intro.classList.add('is-out');
      setTimeout(() => (intro.hidden = true), 900);
    }
    if (pop && !pop.hidden) togglePop(false);
    syncPressed();
    requestAnimationFrame(emitInset);
  }

  function togglePop(open = pop.hidden) {
    pop.hidden = !open;
    tools.querySelector('[data-act=settings]').setAttribute('aria-expanded', String(open));
  }

  function setHot(id) {
    if (id === hotRoom) return;
    hotRoom = id;
    for (const el of sheet.querySelectorAll('[data-room]')) el.classList.toggle('is-hot', el.dataset.room === id);
    for (const b of pool) b.classList.toggle('is-hot', !!id && b.dataset.hotspot === id);
  }

  // ── booking form (demo: nothing leaves the page) ───────────────────────────
  const form = modal.querySelector('form');
  const done = modal.querySelector('.modal-done');
  function validate() {
    const v = Object.fromEntries(new FormData(form));
    const errors = {
      name: v.name.trim().split(/\s+/).filter(Boolean).length < 2 ? BOOKING.errors.name : '',
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim()) ? '' : BOOKING.errors.email,
      phone: v.phone.replace(/\D/g, '').length >= 6 ? '' : BOOKING.errors.phone,
      privacy: form.elements.privacy.checked ? '' : BOOKING.errors.privacy,
    };
    let first = null;
    for (const [k, msg] of Object.entries(errors)) {
      form.querySelector(`[data-err=${k}]`).textContent = msg;
      form.elements[k].setAttribute('aria-invalid', String(!!msg));
      if (msg && !first) first = form.elements[k];
    }
    first?.focus();
    return !first;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    form.hidden = true;
    done.hidden = false;
    done.querySelector('button').focus();
  });

  // ── events ─────────────────────────────────────────────────────────────────
  const ACTIONS = {
    home: () => getState().mode !== 'intro' && emit('nav:go', { mode: 'exterior' }),
    enter: () => emit('nav:go', { mode: 'exterior' }),
    progetto: () => emit('progetto:open', {}),
    booking: () => emit('booking:open', { unitId: getState().unitId }),
    'close-modal': () => emit('booking:close'),
    back: () => emit('nav:back'),
    'enter-space': () => {
      const s = getState();
      emit('nav:go', { mode: 'room', unitId: s.unitId, roomId: getSpace(s.unitId)?.rooms[0]?.id });
    },
    settings: () => togglePop(),
    tour: () => {
      if (!pop.hidden) togglePop(false);
      emit('tour:request', {});
    },
    fullscreen: () => {
      togglePop(false);
      if (document.fullscreenElement) document.exitFullscreen?.();
      else document.documentElement.requestFullscreen?.().catch(() => {});
    },
    'sheet-toggle': (el) => {
      el.closest('.hud-panel').classList.toggle('is-collapsed');
      requestAnimationFrame(emitInset);
    },
  };
  const onClick = (e) => {
    const t = e.target.closest('[data-act],[data-mode],[data-unit],[data-service],[data-hotspot],[data-room],[data-mood],[data-stop],[data-filter],[data-time],[data-quality]');
    if (!pop.hidden && !e.target.closest('.tools-menu')) togglePop(false);
    if (!t || !root.contains(t)) {
      if (e.target === modal) emit('booking:close');
      return;
    }
    const d = t.dataset;
    if (d.act) ACTIONS[d.act]?.(t);
    else if (d.mode) emit('nav:go', { mode: d.mode });
    else if (d.unit) emit('nav:go', { mode: 'unit', unitId: d.unit });
    else if (d.service) emit('nav:go', { mode: 'unit', unitId: d.service });
    else if (d.hotspot) emit('hotspot:click', { id: d.hotspot, kind: d.kind });
    else if (d.room) emit('nav:go', { mode: 'room', unitId: getState().unitId, roomId: d.room });
    else if (d.mood) setState({ mood: d.mood });
    else if (d.time) emit('time:request', { time: d.time });
    else if (d.quality) {
      emit('quality:request', { level: d.quality });
      togglePop(false);
    } else if (d.filter) {
      for (const b of panelRes.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', String(b === t));
      for (const c of panelRes.querySelectorAll('.card')) c.hidden = d.filter !== 'all' && c.dataset.typology !== d.filter;
    } else if (d.stop) {
      const stop = ARRIVO.stops.find((x) => x.id === d.stop);
      if (stop.spaceId) emit('nav:go', { mode: 'room', unitId: stop.spaceId });
      else {
        stopId = stop.id;
        emit('nav:go', { mode: 'arrivo', shot: stop.id === 'contesto' ? 'contesto' : 'arrivo' });
        sync();
      }
    }
  };
  root.addEventListener('click', onClick);
  for (const ev of ['pointerover', 'focusin']) {
    panelRes.addEventListener(ev, (e) => {
      const b = e.target.closest('[data-unit]');
      if (b) setState({ hoverUnit: b.dataset.unit });
    });
    sheet.addEventListener(ev, (e) => setHot(e.target.closest('[data-room]')?.dataset.room || null));
    hotspots.addEventListener(ev, (e) => setHot(e.target.closest('[data-kind=room]')?.dataset.hotspot || null));
  }
  for (const ev of ['pointerleave', 'focusout']) {
    panelRes.addEventListener(ev, () => setState({ hoverUnit: null }));
    sheet.addEventListener(ev, () => setHot(null));
    hotspots.addEventListener(ev, () => setHot(null));
  }
  const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable]');
  const onKey = (e) => {
    const s = getState();
    if (e.key === 'Escape') {
      if (!pop.hidden) togglePop(false);
      else if (!modal.hidden) emit('booking:close');
      else if (s.panel === 'progetto') emit('progetto:close');
      else if (s.mode === 'room' || s.mode === 'unit') emit('nav:back');
      return;
    }
    if (typing(e.target) || s.panel || e.metaKey || e.ctrlKey || e.altKey) return;
    if (s.mode === 'unit' && /^[1-9]$/.test(e.key)) {
      const r = getSpace(s.unitId)?.rooms[Number(e.key) - 1];
      if (r) emit('nav:go', { mode: 'room', unitId: s.unitId, roomId: r.id });
    }
  };
  window.addEventListener('keydown', onKey);
  const onResize = () => requestAnimationFrame(emitInset);
  window.addEventListener('resize', onResize);

  offs.push(
    on('change', ({ keys }) => {
      if (keys.includes('unitId') && getState().unitId == null) sheetFor = null;
      if (keys.some((k) => k === 'mode' || k === 'unitId' || k === 'roomId')) sync();
      else syncPressed();
    }),
    on('heading', ({ deg }) => {
      compass.style.setProperty('--deg', `${deg}deg`);
      compass.lastElementChild.textContent = CARDINALS[Math.round(deg / 45) % 8];
    }),
    on('hotspots', (list) => {
      while (pool.length < list.length) {
        const b = h('<button class="hotspot" hidden><i></i><span></span></button>');
        hotspots.appendChild(b);
        pool.push(b);
      }
      for (let i = 0; i < pool.length; i++) {
        const b = pool[i];
        const d = list[i];
        if (!d || !d.visible) {
          if (!b.hidden) b.hidden = true;
          continue;
        }
        if (b.hidden) b.hidden = false;
        if (b.dataset.hotspot !== String(d.id) || b.dataset.kind !== d.kind) {
          b.dataset.hotspot = d.id;
          b.dataset.kind = d.kind;
          b.firstElementChild.innerHTML = d.kind === 'room' ? d.index : d.kind === 'door' ? ICON.door : '';
          b.lastElementChild.textContent = d.name;
          b.setAttribute('aria-label', d.kind === 'door' ? `Vai in: ${d.name}` : d.kind === 'view' ? `Punto di vista: ${d.name}` : `${d.index}. ${d.name}`);
          b.classList.toggle('is-hot', d.kind === 'room' && d.id === hotRoom);
        }
        b.style.transform = `translate3d(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px, 0)`;
      }
    }),
    on('loader:progress', ({ p, label }) => ui.setProgress(p, label)),
    on('loader:done', () => ui.ready()),
    on('tour', ({ running } = {}) => {
      root.dataset.tour = running ? 'on' : 'off';
      tools.querySelector('[data-k=tour-label]').textContent = running ? 'Ferma il tour' : 'Tour guidato';
      clearTimeout(toastTimer);
      if (running) {
        toast.textContent = mobile.matches ? 'Tour guidato · tocca per fermarlo' : 'Tour guidato · un clic o un tasto per fermarlo e proseguire da soli';
        toast.hidden = false;
      } else toast.hidden = true;
    }),
    on('booking:open', ({ unitId } = {}) => {
      opener = document.activeElement;
      form.hidden = false;
      done.hidden = true;
      if (unitId && getUnitInfo(unitId)) form.elements.unit.value = unitId;
      modal.hidden = false;
      setState({ panel: 'booking' });
      form.elements.name.focus();
    }),
    on('booking:close', () => {
      modal.hidden = true;
      if (getState().panel === 'booking') setState({ panel: null });
      opener?.focus?.();
    }),
    on('context:lost', () => say('Il browser ha sospeso la grafica 3D: attendi qualche istante o ricarica la pagina.', 8000)),
    on('context:restored', () => say('Grafica 3D ripristinata.'))
  );

  const ui = {
    root,
    progetto,
    setProgress(p, label) {
      const bar = intro.querySelector('.hud-loader');
      const v = Math.max(0, Math.min(1, p));
      bar.style.setProperty('--p', String(v));
      bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      if (label) intro.querySelector('[data-k=label]').textContent = `${label} · ${Math.round(v * 100)}%`;
    },
    ready() {
      ui.setProgress(1);
      intro.querySelector('.intro-load').hidden = true;
      intro.querySelector('.intro-cta').hidden = false;
    },
    dispose() {
      offs.forEach((off) => off());
      progetto.dispose();
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      clearTimeout(hintTimer);
      clearTimeout(toastTimer);
      root.innerHTML = '';
    },
  };
  intro.classList.add('is-on');
  sync();
  return ui;
}
