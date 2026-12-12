# Fo.Ro Living – foresta romana · concept 3D esplorabile

Sito-esperienza in tempo reale per **Fo.Ro Living** (Via delle Sette Chiese SNC, angolo Piazza dei
Navigatori, Roma): l'edificio al tramonto, il listino delle residenze, lo spaccato di ogni alloggio e
la visita in prima persona di ogni stanza e di ogni spazio comune.

> **Concept dimostrativo non ufficiale.** Non è il sito del progetto e non è affiliato a chi lo
> sviluppa o lo commercializza. Gli ambienti 3D sono generati in tempo reale dal codice; tutto il
> materiale è illustrativo e non costituisce vincolo contrattuale. La stessa avvertenza è sempre
> visibile dentro il sito.

![Hero](docs/screenshots/01-intro.jpg)

| | |
|---|---|
| ![Listino](docs/screenshots/02-residenze.jpg) | ![Spaccato](docs/screenshots/03-spaccato.jpg) |
| ![Soggiorno](docs/screenshots/04-soggiorno.jpg) | ![Camera](docs/screenshots/05-camera.jpg) |
| ![Bagno, finitura chiara](docs/screenshots/06-bagno.jpg) | ![Bagno, finitura scura](docs/screenshots/06b-bagno-scuro.jpg) |
| ![Servizi](docs/screenshots/07-servizi.jpg) | ![Rooftop](docs/screenshots/08-rooftop.jpg) |
| ![Arrivo](docs/screenshots/09-arrivo.jpg) | ![Sera](docs/screenshots/10-sera.jpg) |

Le schermate sono state catturate con un renderer software (senza scheda grafica): su un computer
normale l'immagine è più fluida e più definita.

## Avvio

Serve Node.js 20.19 o successivo (consigliato 22).

```bash
npm install
```

```bash
npm run dev
```

Poi aprire l'indirizzo indicato nel terminale (di norma `http://localhost:5173`).

Versione di produzione (cartella `dist`, statica: si può caricare su qualunque hosting):

```bash
npm run build
```

```bash
npm run preview
```

### Pubblicazione

Su Vercel, Netlify, Cloudflare Pages e simili: cartella del progetto `foro-living`, comando di build
`npm run build`, cartella di output `dist`. Non servono server, database né chiavi.

Il concept è pubblicato su Vercel come progetto a sé, `foro-living-concept`, non collegato a questo
repository: gli aggiornamenti si ripubblicano a mano (con la CLI, dalla cartella `foro-living`:
`vercel link --project foro-living-concept`, poi `vercel deploy --prod`). `vercel.json` fissa build,
cache delle risorse e intestazione `noindex`; `.vercelignore` lascia fuori ciò che la build non usa.

## Cosa si può fare

- **Tour guidato** – dall'intro (o dal menu in basso a destra) il sito si racconta da solo in circa
  un minuto e mezzo: edificio, una residenza dallo spaccato alle stanze, rooftop, arrivo. Un clic o
  un tasto lo ferma e si prosegue da soli.
- **Residenze** – i 7 tagli in vendita con planimetria in miniatura, prezzo «a partire da» e
  disponibilità; passando su una scheda la residenza si illumina sull'edificio.
- **Spaccato** – la camera vola dentro l'edificio, i piani sopra si sollevano e l'alloggio appare
  arredato, con i punti numerati delle stanze (tasti `1`–`9`).
- **Visita** – in ogni stanza si entra in prima persona: trascinare per guardarsi intorno, clic sul
  pavimento o `W A S D` / frecce per camminare, rotellina per lo zoom, porte per passare da una
  stanza all'altra, `Esc` per tornare allo spaccato. Gli specchi riflettono davvero.
- **Servizi** – rooftop garden, putting green, coworking, lobby e living room, palestra, area relax,
  locker: tutti visitabili allo stesso modo.
- **Arrivo** – la piazza ad altezza d'uomo, con le tappe (piazza, lobby, rooftop, contesto).
- **Finiture** chiaro / scuro, **ora del giorno** (giorno, tramonto, sera), qualità grafica.
- **Il progetto** – concept, listino, interni, servizi, location, architetto, cantiere, stampa,
  contatti.
- **Prenota una visita** – modulo dimostrativo: valida i campi ma non invia nulla.

### Indirizzi diretti

| Indirizzo | Apre |
|---|---|
| `#/residenze`, `#/servizi`, `#/arrivo` | le tre viste dell'edificio |
| `#/spazio/C26` | lo spaccato di una residenza (o di uno spazio comune, es. `#/spazio/rooftop`) |
| `#/spazio/C26/soggiorno` | la visita di una stanza |
| `?q=low` · `?q=medium` · `?q=high` | qualità grafica |
| `?time=giorno` · `?time=tramonto` · `?time=sera` | ora del giorno |

## Cosa è reale e cosa è indicativo

**Dai materiali pubblici del progetto** (sito e dossier, consultati l'11 dicembre 2026): nome,
indirizzo, sviluppatore e architetto, classe energetica, i sette tagli con sigla, prezzo «a partire
da» e disponibilità, l'elenco dei servizi, i testi, le notizie di cantiere, la rassegna stampa e i
contatti. Le **piante dei sette alloggi** sono ricalcate dalle planimetrie pubblicate (muri, porte,
vetrate, terrazze, disposizione degli arredi).

**Indicativo, da sostituire con i dati ufficiali:** la posizione di ciascuna residenza nell'edificio
(piano ed esposizione non sono pubblicati), le metrature (non pubblicate: il sito non le mostra),
la distribuzione interna degli spazi comuni, i modelli degli arredi e il dettaglio dei materiali, il
contesto urbano attorno all'edificio. Prezzi e disponibilità cambiano: vanno riallineati al listino
ufficiale prima di qualunque uso pubblico.

## Come è fatto

Nessuna immagine, nessun modello e nessun video esterno: geometrie, texture, vegetazione, cielo e
luci sono generati dal codice all'avvio.

- `src/data/` – contenuti (`project.js`) e planimetrie (`layouts.js`): stanze, porte, vetrate, arredi.
- `src/exterior/` – edificio, facciate, vegetazione, piazza, città, cielo e ore del giorno.
- `src/interiors/` – muri con spessori e aperture, soffitti, arredi (8 famiglie), luci delle stanze.
- `src/explore/` – spaccato (`dollhouse.js`), visita a piedi (`walk.js`), specchi (`mirrors.js`),
  tour guidato (`tour.js`).
- `src/materials/` – libreria di materiali e texture procedurali, due finiture.
- `src/ui/` – interfaccia (`hud.js`), pagina «Il progetto», stili.
- `src/core/` – renderer, post-produzione, regia della camera, stato e navigazione.

Controllo delle planimetrie (stanze chiuse, porte, arredi dentro i muri):

```bash
npm run validate
```

Tecnologie: three.js, postprocessing, n8ao, GSAP, Vite; caratteri Cormorant Garamond e Manrope
inclusi nel pacchetto (nessuna richiesta a servizi esterni).

## Limiti noti

- È grafica 3D in tempo reale, non render fotografici: la resa dipende dalla scheda grafica. La
  qualità si adatta da sola e si può cambiare dal menu in basso a destra; su telefoni datati
  conviene «Bassa».
- I riflessi reali degli specchi sono attivi solo a qualità media e alta.
- Gli ambienti sono senza persone; la vegetazione è procedurale.
- Il modulo di prenotazione è dimostrativo: nessun dato lascia la pagina.

## Nota legale

Fo.Ro Living, i nomi delle società e dei professionisti citati e i relativi marchi appartengono ai
rispettivi titolari. Questo lavoro è una proposta dimostrativa realizzata in autonomia: prima di
pubblicarlo o mostrarlo a terzi come materiale del progetto serve il consenso dei titolari.
