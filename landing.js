// landing.js — Scroll-Treiber der Startseite. render.js ruft anbinden(main) nach jedem Zeichnen des Starts auf und
// loesen() beim Verlassen. Der Treiber setzt nur eine Zahl (--u, 0 bis 5) auf die Buehne, alles Weitere rechnet landing.css.
import { S } from './core.js';
import { L, baende, nahBlatt, nahWort, belegHtml } from './views/landing.js';

const SCHRITTE = 5;                 // Laenge des Films in Schritten, passend zu den Zeitpunkten in landing.css
const NAH = 4.75, WAHL_AB = 3.7;    // Schritt, in dem die Zeile fertig markiert ist, und ab dem die Auswahl bedienbar ist
const ZITAT_MIN = 15;               // kleinste Schrift in px fuer das Zitat auf dem Blatt
const MERKER = 'start-gesehen';
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const hochGenug = matchMedia('(min-height: 620px)');

const filmMoeglich = () => !ruhig.matches && hochGenug.matches;
L.film = filmMoeglich();
try { L.wieder = localStorage.getItem(MERKER) === '1'; } catch {}

let breite = window.innerWidth; // Breite, fuer die L.film zuletzt entschieden wurde
let ab = null; // AbortController der aktuellen Bindung

// Die Schriften laden neben dem Start her (index.html). Gemessen wird, wenn sie da sind, spaetestens nach SCHRIFT_WARTEN.
const SCHRIFT_WARTEN = 3000;
const blattSchriften = document.getElementById('schriften');
const schriftenDa = new Promise(fertig => {
  if (!blattSchriften || blattSchriften.sheet) { fertig(); return; }
  ['load', 'error'].forEach(t => blattSchriften.addEventListener(t, fertig, { once: true }));
  setTimeout(fertig, SCHRIFT_WARTEN);
}).then(() => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 100); })).then(() => document.fonts.ready);

const merken = () => { try { localStorage.setItem(MERKER, '1'); } catch {} };

export function loesen() {
  if (ab) merken();
  ab?.abort();
  ab = null;
}

export function anbinden(main) {
  ab?.abort();
  ab = new AbortController();
  const { signal } = ab;
  // Beide Fragenfelder teilen sich einen Text, damit ein Neuzeichnen nichts loescht.
  main.querySelectorAll('#start-q, #start-q2').forEach(f => f.addEventListener('input', e => { S.frage = e.target.value; }, { signal }));
  const film = main.querySelector('.film');
  if (!film) return;
  const buehne = film.querySelector('.buehne'), blatt = film.querySelector('#nah-blatt');

  // Am Rechner liegt der Film schon unter dem Einstieg (negativer Abstand in landing.css). Solange der Einstieg
  // wegscrollt, wartet der Stapel; erst danach laeuft --u los.
  const vorlauf = () => Math.max(0, -parseFloat(getComputedStyle(film).marginTop) || 0);
  const strecke = () => Math.max(1, film.offsetHeight - buehne.offsetHeight - vorlauf());
  // Am Rechner haftet die Buehne unter der festen Kopfleiste, deshalb beginnt der Film um deren Hoehe frueher.
  const oben = () => film.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(buehne).top) || 0) + vorlauf();
  const zeichnen = () => {
    if (!L.film) return;
    const u = Math.min(1, Math.max(0, (window.scrollY - oben()) / strecke())) * SCHRITTE;
    const v = vorlauf();
    buehne.style.setProperty('--u', u.toFixed(4));
    buehne.style.setProperty('--e', v ? Math.min(1, Math.max(0, 1 + (window.scrollY - oben()) / v)).toFixed(3) : '1');
    buehne.toggleAttribute('data-nah', u >= WAHL_AB);
    buehne.toggleAttribute('data-uebersicht', u >= 2.9 && u <= 3.5);
    if (u >= SCHRITTE) merken();
  };
  const zuSchritt = (u, behavior) => window.scrollTo({ top: oben() + strecke() * u / SCHRITTE, behavior });

  // Die Markierung liegt als eigener Balken hinter jeder Textzeile, so laeuft sie wie ein Stift Zeile fuer Zeile.
  const balken = mark => {
    const eltern = mark.parentElement, b = eltern.getBoundingClientRect();
    const zeilen = [...mark.getClientRects()].filter(r => r.width > 1);
    const neu = zeilen.map((r, i) => {
      const s = document.createElement('span');
      s.className = 'strich';
      s.setAttribute('aria-hidden', 'true');
      Object.assign(s.style, { left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      s.style.setProperty('--z', i);
      s.style.setProperty('--n', zeilen.length);
      return s;
    });
    eltern.prepend(...neu);
    return neu;
  };
  const striche = () => {
    blatt.querySelectorAll('.strich').forEach(e => e.remove());
    const mark = blatt.querySelector('mark');
    if (L.film && mark) balken(mark);
  };

  // Das Blatt hat eine feste Hoehe. Gesucht ist die groesste Schrift, mit der auch das laengste Zitat hineinpasst. Sie gilt
  // fuer alle Parteien gleich, damit keine kleiner gesetzt ist. false heisst: hier passt der Film nicht.
  const schriftAnpassen = () => {
    buehne.style.removeProperty('--zitat');
    const probe = blatt.cloneNode(false);
    probe.removeAttribute('id');
    probe.removeAttribute('aria-live');
    Object.assign(probe.style, { position: 'absolute', visibility: 'hidden' });
    probe.inert = true;
    blatt.parentElement.append(probe);
    let groesse = null, passt = true;
    for (const b of baende()) {
      probe.innerHTML = nahBlatt(b);
      const satz = probe.querySelector('.lb-satz'), zitat = probe.querySelector('.lb-zitat');
      if (!zitat) continue;
      groesse ??= parseFloat(getComputedStyle(zitat).fontSize);
      const zuHoch = () => satz.scrollHeight > satz.clientHeight + 1;
      zitat.style.fontSize = `${groesse}px`;
      while (zuHoch() && groesse > ZITAT_MIN) zitat.style.fontSize = `${groesse = Math.max(ZITAT_MIN, groesse - 1)}px`;
      if (zuHoch()) passt = false;
    }
    probe.remove();
    if (groesse) buehne.style.setProperty('--zitat', `${groesse}px`);
    return passt;
  };

  const waehlen = id => {
    const b = baende().find(x => x.id === id);
    if (!b) return;
    L.wahl = id;
    blatt.innerHTML = nahBlatt(b);
    const beleg = main.querySelector('#beleg');
    if (beleg) beleg.innerHTML = belegHtml(b);
    film.querySelectorAll('.nah-wahl button').forEach(k => k.setAttribute('aria-pressed', String(k.dataset.id === id)));
    film.querySelectorAll('.band').forEach(k => k.classList.toggle('gewaehlt', k.dataset.band === id));
    film.querySelector('[data-wort="5"]').innerHTML = nahWort(b);
    striche();
  };
  const nachziehen = () => blatt.querySelectorAll('.strich').forEach((s, i) => s.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    { duration: 260, delay: 80 + i * 200, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' }));

  film.addEventListener('click', e => {
    const knopf = e.target.closest('.nah-wahl button');
    if (knopf) {
      waehlen(knopf.dataset.id);
      if (L.film) { if (parseFloat(buehne.style.getPropertyValue('--u')) < NAH) zuSchritt(NAH, 'instant'); nachziehen(); }
      return;
    }
    // Eine aufgeschlagene Seite antippen ist eine Abkuerzung, dieselbe Auswahl steht als Knopfreihe unter dem Blatt.
    const seite = e.target.closest('.werk li');
    if (!seite || !buehne.hasAttribute('data-uebersicht')) return;
    waehlen(seite.dataset.band);
    zuSchritt(NAH, 'smooth');
  }, { signal });
  // Wer mit der Tastatur in die Auswahl springt, soll sie auch sehen, egal wo der Film gerade steht.
  // Setzt render.js nach einem Neuzeichnen den Fokus zurueck, darf das nicht springen: deshalb erst einen Takt spaeter.
  let bereit = false;
  setTimeout(() => { bereit = true; });
  film.addEventListener('focusin', e => {
    if (bereit && L.film && e.target.matches('.nah-wahl button:focus-visible') && !buehne.hasAttribute('data-nah')) zuSchritt(NAH, 'instant');
  }, { signal });

  // Beim ersten Laden streicht der Marker einmal ueber den zweiten Satz der Ueberschrift, danach steht er fest.
  const satz = main.querySelector('.einstieg .stelle-marke');
  if (satz && !L.begruesst && !ruhig.matches) {
    satz.classList.add('wartet');
    schriftenDa.then(async () => {
      if (signal.aborted) return;
      L.begruesst = true;
      const teile = balken(satz);
      await Promise.allSettled(teile.map((s, i) => s.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        { duration: 420, delay: 250 + i * 340, fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)' }).finished));
      satz.classList.remove('wartet');
      teile.forEach(s => s.remove());
    });
  }

  let bild = 0;
  window.addEventListener('scroll', () => { bild ||= requestAnimationFrame(() => { bild = 0; if (!signal.aborted) zeichnen(); }); }, { passive: true, signal });
  // Nur Breite oder Bewegungswunsch entscheiden neu ueber die Fassung. Klappt am Handy bloss die Adressleiste ein,
  // darf die Seite nicht um Tausende Pixel laenger oder kuerzer werden.
  const neuEntscheiden = () => { breite = window.innerWidth; L.film = filmMoeglich(); neuMessen(true); };
  const neuMessen = entscheiden => {
    film.classList.toggle('film-an', L.film);
    if (L.film && !schriftAnpassen() && entscheiden) film.classList.toggle('film-an', L.film = false);
    if (!L.film) ['data-nah', 'data-uebersicht'].forEach(a => buehne.removeAttribute(a));
    striche();
    zeichnen();
  };
  window.addEventListener('resize', () => (window.innerWidth === breite ? neuMessen() : neuEntscheiden()), { signal });
  ruhig.addEventListener('change', neuEntscheiden, { signal });
  schriftenDa.then(() => { if (!signal.aborted) neuMessen(true); });
  // Kommt eine Schrift noch spaeter, wird nur nachgemessen: die Seite aendert dann nicht mehr ihre Laenge.
  document.fonts.addEventListener('loadingdone', () => neuMessen(), { signal });
  if (window.innerWidth === breite) neuMessen(); else neuEntscheiden();
}
