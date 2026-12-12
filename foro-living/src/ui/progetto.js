// "Il progetto" overlay: the content sections of the site (concept, apartments, interiors, services,
// location, architect, site news, press, contacts) written from data/project.js only.
import './progetto.css';
import { on, emit, getState, setState } from '../core/state.js';
import { PROJECT, NAV, UNITS, LISTINO, CONCEPT, BUILDING, SECTIONS, ARCHITECT, SERVICES, LOCATION, NEWS, MILESTONES, PRESS, CONTACTS, COMPANY, CREDITS, LEGAL, formatPrice, formatDate } from '../data/project.js';
import { logoLockup } from './logo.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ITEMS = [
  ['progetto', 'Progetto'],
  ['appartamenti', 'Appartamenti'],
  ['interni', 'Interni'],
  ['servizi', 'Servizi'],
  ['location', 'Location'],
  ['architetto', 'Architetto'],
  ['news', 'Cantiere'],
  ['press', 'Stampa'],
  ['contatti', 'Contatti'],
];
const block = (b) =>
  `<article class="pg-block">${b.subtitle ? `<div class="label">${esc(b.subtitle)}</div>` : ''}<h3 class="display">${esc(b.title)}</h3><p>${esc(b.body)}</p>${b.points ? `<ul class="pg-points">${b.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</article>`;
const head = (n, label, title, payoff) => `<header class="pg-head"><div class="label"><i>${String(n).padStart(2, '0')}</i>${esc(label)}</div><h2 class="display">${esc(title)}</h2>${payoff ? `<p class="pg-payoff">${esc(payoff)}</p>` : ''}</header>`;

// schematic map: walking times as rings around the building (not to scale, as stated in the note)
function mapSvg() {
  const dir = { appia: [1, -0.25], tormarancia: [0.35, 1], garbatella: [-0.8, -0.75], sanpaolo: [-1, 0.45], romatre: [-0.25, -1] };
  const ring = (m) => 30 + m * 4.1;
  const pins = LOCATION.places
    .map((p) => {
      const [dx, dy] = dir[p.id] || [0, -1];
      const l = Math.hypot(dx, dy);
      const x = 230 + (dx / l) * ring(p.minutes) * 1.2;
      const y = 150 + (dy / l) * ring(p.minutes);
      const ty = y + (dy < 0 ? -22 : 16);
      return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/><text x="${x.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle">${esc(p.name)}<tspan class="m" x="${x.toFixed(1)}" dy="11">${p.minutes} min ${esc(LOCATION.distanceLabel)}</tspan></text></g>`;
    })
    .join('');
  return `<svg class="pg-map" viewBox="0 0 460 300" role="img" aria-label="Mappa schematica dei luoghi raggiungibili a piedi">
    <g class="rings">${[10, 20].map((m) => `<ellipse cx="230" cy="150" rx="${(ring(m) * 1.2).toFixed(1)}" ry="${ring(m).toFixed(1)}"/>`).join('')}</g>
    <g class="roads"><path d="M140 6C180 96 244 168 330 296"/><path d="M40 204C150 152 282 132 420 86"/></g>
    <g class="pins">${pins}</g>
    <g class="home"><circle cx="230" cy="150" r="9"/><circle cx="230" cy="150" r="3.2"/><text x="230" y="176" text-anchor="middle">Fo.Ro Living</text></g>
  </svg>`;
}

function markup() {
  const S = SECTIONS;
  return `<div class="pg" role="dialog" aria-modal="true" aria-label="${esc(NAV.progetto)}" hidden>
  <aside class="pg-side">
    <div class="pg-brand">${logoLockup({ size: 34 })}</div>
    <nav class="pg-nav" aria-label="Capitoli">${ITEMS.map(([id, label], i) => `<button data-goto="${id}"><i>${String(i + 1).padStart(2, '0')}</i>${esc(label)}</button>`).join('')}</nav>
    <div class="pg-side-foot"><button class="pill pill--solid" data-pg="residenze">Esplora in 3D</button><button class="pill pill--ghost" data-pg="booking">${esc(NAV.cta)}</button></div>
  </aside>
  <button class="round glass pg-x" data-pg="close" aria-label="Chiudi"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>
  <div class="pg-main" tabindex="-1">
    <section class="pg-hero">
      <div class="label">${esc(PROJECT.address.full)}</div>
      <h1 class="display">${esc(PROJECT.name)}<em>${esc(PROJECT.tagline)}</em></h1>
      <p>${esc(PROJECT.summary)}</p>
      <dl class="pg-stats">
        <div><dt>Residenze disponibili</dt><dd>${PROJECT.unitsLeft}</dd></div>
        <div><dt>Classe energetica</dt><dd>${esc(PROJECT.energyClass)}</dd></div>
        <div><dt>Livelli fuori terra</dt><dd>${BUILDING.levelsAboveGround}</dd></div>
        <div><dt>Rooftop</dt><dd>40 m</dd></div>
      </dl>
    </section>

    <section class="pg-sec" id="pg-progetto">${head(1, S.progetto.label, CONCEPT.title, S.progetto.payoff)}
      <div class="pg-cols">
        <div class="pg-tree" aria-label="${esc(CONCEPT.title)}">${CONCEPT.levels.map((l) => `<div class="pg-tree-row"><b class="display">${esc(l.metaphor)}</b><span>${esc(l.level)}</span><em>${esc(l.use)}</em></div>`).join('')}</div>
        <div><p class="pg-lead">${esc(CONCEPT.intro)}</p><p>${esc(BUILDING.description)}</p><ul class="pg-points">${BUILDING.sustainability.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
      <div class="pg-grid">${S.progetto.blocks.map(block).join('')}</div>
    </section>

    <section class="pg-sec" id="pg-appartamenti">${head(2, S.appartamenti.label, LISTINO.title, S.appartamenti.payoff)}
      <div class="pg-grid pg-grid--3">${S.appartamenti.blocks.map(block).join('')}</div>
      <div class="pg-table" role="table" aria-label="Listino">${UNITS.map(
        (u) => `<button role="row" data-unit="${u.id}"><span class="display">${esc(u.name)}</span><span>${esc(u.summary)}</span><span class="pg-av">${esc(LISTINO.availableLabel(u.available))}</span><b class="display"><small>${esc(LISTINO.priceLabel)}</small>${formatPrice(u.priceFrom)}</b></button>`
      ).join('')}</div>
      <p class="pg-note">${esc(LISTINO.disclaimer)}</p>
    </section>

    <section class="pg-sec" id="pg-interni">${head(3, S.interni.label, S.interni.title, S.interni.payoff)}
      <div class="pg-cols">
        <div><p class="pg-lead">${esc(S.interni.intro)}</p><h3 class="display">${esc(S.interni.materialsTitle)}</h3><p>${esc(S.interni.materialsIntro)}</p>
          <div class="pg-mats">${S.interni.materials.map((m) => `<figure><i class="mat mat--${m.id}"></i><figcaption><b>${esc(m.name)}</b>${esc(m.note)}</figcaption></figure>`).join('')}</div></div>
        <div><h3 class="display">${esc(S.interni.styleTitle)}</h3><p>${esc(S.interni.styleBody)}</p>
          <div class="pg-partner"><div class="label">${esc(S.interni.partner.role)}</div><b class="display">${esc(S.interni.partner.name)}</b><ul class="pg-points">${S.interni.partner.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      </div>
    </section>

    <section class="pg-sec" id="pg-servizi">${head(4, S.servizi.label, S.servizi.title, S.servizi.payoff)}
      <p class="pg-lead">${esc(S.servizi.intro)}</p>
      <div class="pg-grid pg-grid--3">${SERVICES.map((s) => `<button class="pg-card" data-service="${s.spaceId}"><span class="label">${esc(s.name)}</span><b class="display">${esc(s.title)}</b><span>${esc(s.body)}</span><em>Entra nello spazio →</em></button>`).join('')}</div>
    </section>

    <section class="pg-sec" id="pg-location">${head(5, S.location.label, LOCATION.title, S.location.payoff)}
      <div class="pg-cols">
        <div><p class="pg-lead">${esc(S.location.intro)}</p>${S.location.messages.map((m) => `<article class="pg-block"><h3 class="display">${esc(m.title)}</h3><p>${esc(m.body)}</p></article>`).join('')}</div>
        <div>${mapSvg()}<ul class="pg-dist">${LOCATION.places.map((p) => `<li><span>${esc(p.name)}</span><b>${p.minutes} min</b></li>`).join('')}</ul><p class="pg-note">${esc(LOCATION.note)}</p></div>
      </div>
    </section>

    <section class="pg-sec" id="pg-architetto">${head(6, 'Architetto', ARCHITECT.title)}
      <div class="pg-cols"><blockquote class="display">${esc(ARCHITECT.quoteIdea)}<cite>Il pensiero dello studio, in sintesi</cite></blockquote>
        <div><p class="pg-lead">${esc(ARCHITECT.studio)}</p><ul class="pg-points">${ARCHITECT.facts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    </section>

    <section class="pg-sec" id="pg-news">${head(7, S.news.label, S.news.title, S.news.headline)}
      <dl class="pg-stats"><div><dt>Avvio dei lavori</dt><dd>${formatDate(MILESTONES.worksStarted)}</dd></div><div><dt>Struttura quasi in quota</dt><dd>${formatDate(MILESTONES.structureNearTop)}</dd></div><div><dt>Unità vendute · ${formatDate(MILESTONES.soldShare.asOf)}</dt><dd>${Math.round(MILESTONES.soldShare.value * 100)}%</dd></div></dl>
      <p class="pg-note">Dato di vendita: fonte ${esc(MILESTONES.soldShare.source)}.</p>
      <ol class="pg-news">${NEWS.map((n) => `<li><time datetime="${n.date}">${formatDate(n.date)}</time><b>${esc(n.title)}</b><span>${esc(n.text)}</span></li>`).join('')}</ol>
    </section>

    <section class="pg-sec" id="pg-press">${head(8, S.press.label, 'Dicono di Fo.Ro Living', S.press.highlight)}
      <ol class="pg-press">${PRESS.map((p) => `<li><time datetime="${p.date}">${formatDate(p.date)}</time><span class="label">${esc(p.outlet)}</span><b class="display">${esc(p.title)}</b></li>`).join('')}</ol>
    </section>

    <section class="pg-sec" id="pg-contatti">${head(9, S.contatti.label, NAV.cta)}
      <div class="pg-cols">
        <div><ul class="pg-contacts"><li><span class="label">Vendite</span><a class="display" href="${CONTACTS.salesPhoneHref}">${esc(CONTACTS.salesPhone)}</a></li><li><span class="label">Email</span><a class="display" href="${CONTACTS.emailHref}">${esc(CONTACTS.email)}</a></li><li><span class="label">Indirizzo</span><span>${esc(CONTACTS.address)}</span></li>
          <li><span class="label">${esc(COMPANY.role)}</span><span>${esc(COMPANY.name)} · ${esc(COMPANY.address)}<br>${esc(COMPANY.phone)} · ${esc(COMPANY.vat)} · ${esc(COMPANY.rea)}</span></li></ul>
          <button class="pill pill--solid pill--lg" data-pg="booking">${esc(NAV.cta)}</button></div>
        <div><ul class="pg-credits">${CREDITS.map((c) => `<li><span>${esc(c.role)}</span><b>${esc(c.name)}</b></li>`).join('')}</ul></div>
      </div>
      <p class="pg-legal">${LEGAL.lines.map(esc).join(' ')} ${esc(LEGAL.staging)} ${esc(LEGAL.concept)} ${esc(PROJECT.sourceNote)}</p>
    </section>
  </div></div>`;
}

/** createProgetto({ container }) → { open(section?), close(), isOpen, dispose() }; listens to 'progetto:open' / 'progetto:close'. */
export function createProgetto({ container } = {}) {
  let el = null;
  let main = null;
  let spy = null;
  let opener = null;

  function build() {
    const t = document.createElement('template');
    t.innerHTML = markup().trim();
    el = t.content.firstElementChild;
    main = el.querySelector('.pg-main');
    (container || document.body).appendChild(el);
    const links = [...el.querySelectorAll('[data-goto]')];
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-goto],[data-pg],[data-unit],[data-service]');
      if (!b) return;
      const d = b.dataset;
      if (d.goto) return api.scrollTo(d.goto);
      api.close();
      if (d.pg === 'booking') emit('booking:open', {});
      else if (d.pg === 'residenze') getState().mode === 'intro' && emit('nav:go', { mode: 'exterior' });
      else if (d.unit || d.service) emit('nav:go', { mode: 'unit', unitId: d.unit || d.service });
    });
    if ('IntersectionObserver' in window) {
      spy = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            const id = en.target.id.replace('pg-', '');
            for (const l of links) l.toggleAttribute('aria-current', l.dataset.goto === id);
          }
        },
        { root: main, rootMargin: '-20% 0px -70% 0px' }
      );
      for (const s of el.querySelectorAll('.pg-sec')) spy.observe(s);
    }
  }

  const api = {
    open(section) {
      if (!el) build();
      opener = document.activeElement;
      el.hidden = false;
      setState({ panel: 'progetto' });
      main.scrollTop = 0;
      if (section) api.scrollTo(section, 'auto');
      main.focus({ preventScroll: true });
    },
    scrollTo(id, behavior = 'smooth') {
      el?.querySelector(`#pg-${id}`)?.scrollIntoView({ behavior, block: 'start' });
    },
    close() {
      if (!el || el.hidden) return;
      el.hidden = true;
      if (getState().panel === 'progetto') setState({ panel: null });
      opener?.focus?.();
    },
    get isOpen() {
      return !!el && !el.hidden;
    },
    dispose() {
      offOpen();
      offClose();
      spy?.disconnect();
      el?.remove();
    },
  };
  const offOpen = on('progetto:open', (o = {}) => api.open(o.section));
  const offClose = on('progetto:close', () => api.close());
  return api;
}
