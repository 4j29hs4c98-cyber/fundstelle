// views/start.js — Einstieg mit Fragenfeld. Beim ersten Besuch folgt die Geschichte "Vom Stapel zur Zeile" (landing.js),
// danach der Alltag: Themenreihe, Themen des Tages, naechste eigene Wahl und Fragen zu den eigenen Themen.
// Wer schon hier war, sieht gleich den Alltag. #start/rundgang zeigt die Geschichte immer. Neue Abstimmungen stehen auf der Frage, Gemerktes unter Themen.
import { tr, plural } from '../i18n.js';
import { esc, S } from '../core.js';
import { tageBis, thema, themenSortiert, fragenZuThema, frageSuche } from '../content.js';
import { profil, hatProfil, naechsteEigeneWahl } from '../profil.js';
import { pfeil, termin, demoHinweis } from './teile.js';
import { vergleichLink } from './vergleich.js';
import { aktuellHtml } from './nachrichten.js';
import { L, geschichte, kiHinweis } from './landing.js';

const HINWEIS_TAGE = 90;

// Vorschlaege beim Tippen: nur aufbereitete Fragen aus der App, sortiert nach Zahl der Treffer (frageSuche), nie nach
// Beliebtheit. Wird bei jeder Eingabe in #vorschlaege neu gezeichnet, das Feld selbst bleibt unberuehrt (app.js).
export const MAX_VORSCHLAEGE = 5;
export function vorschlaegeHtml(text) {
  const r = String(text ?? '').trim().length >= 3 ? frageSuche(text) : null;
  if (!r?.fragen.length) return '';
  return `<p class="eyebrow">${tr('Already in the app')}</p>
  <ul class="vorschlaege">${r.fragen.slice(0, MAX_VORSCHLAEGE).map(f => `<li><a href="#frage/${esc(f.id)}"><span>${esc(f.frage)}</span>
    <span class="meta">${esc(thema(f.thema)?.titel ?? '')}</span></a></li>`).join('')}</ul>`;
}

function hinweis(w, pr) {
  if (!pr.hinweise || !w?.datum || !pr.themen.length) return '';
  const tage = tageBis(w.datum);
  if (tage > HINWEIS_TAGE) return '';
  return `<section class="hinweis" role="status"><b>${plural(tage, tr('Tomorrow: {name}', { name: esc(w.name) }), tr('In {n} days: {name}', { n: tage, name: esc(w.name) }))}</b>
    <p>${tr('See what the parties say on your topics.')}</p><a class="go" href="${esc(vergleichLink([], pr.themen[0]))}">${tr('Compare')} ${pfeil}</a></section>`;
}

const suchfeld = () => `<form class="search fragefeld" data-form="startfrage" role="search">
    <label class="sr-only" for="start-q">${tr('Ask your own question')}</label>
    <input id="start-q" name="q" type="search" value="${esc(S.frage)}" placeholder="${tr('e.g. Which party wants more for homeless people?')}" autocomplete="off" maxlength="200">
    <button class="btn primary">${tr('Ask')}</button>
  </form>
  <div id="vorschlaege" aria-live="polite"></div>`;

const einstieg = () => `<section class="einstieg"><div class="spalte">
    <h1>${tr('What parties say.')} <br><span class="stelle-marke">${tr('And where it is written.')}</span></h1>
    <p class="lead">${tr('What do the parties want? Fundstelle shows the passage in the election programme, word for word and with its PDF page.')}</p>
    ${suchfeld()}
    <p class="ki-kurz">${tr('Texts on this page: written by a KI.')}</p>
  </div></section>`;

const einstiegKnapp = () => `<section class="einstieg knapp"><div class="spalte">
    <h1>${tr('What should be looked up?')}</h1>
    ${suchfeld()}
    <p class="ki-kurz">${tr('Texts on this page: written by a KI.')}</p>
  </div></section>`;

// Nach der Geschichte zuerst die Themenreihe (Szene 8), im Alltag zuerst die Themen des Tages.
function alltag(nachStory) {
  const pr = profil(), w = naechsteEigeneWahl();
  const meine = pr.themen.flatMap(fragenZuThema);
  const themen = `<h2 class="eyebrow section-label">${tr('Topics')}</h2>
  <nav class="qbar themenreihe" aria-label="${tr('Topics')}">${themenSortiert().map(t => `<a class="qchip" href="#thema/${esc(t.id)}">${esc(t.titel)}</a>`).join('')}</nav>`;
  return `${hinweis(w, pr)}
  ${nachStory ? themen + aktuellHtml() : aktuellHtml() + themen}

  ${meine.length ? `<h2 class="eyebrow section-label">${tr('For you')}</h2>
    <div class="cards">${meine.map(f => `<a class="card link" href="#frage/${esc(f.id)}"><h3>${esc(f.frage)}</h3><span class="meta">${esc(thema(f.thema)?.titel ?? '')}</span></a>`).join('')}</div>` : ''}

  ${w ? `<a class="ballot" href="#wahlen"><div><b>${esc(w.name)}</b><span>${termin(w)}</span></div>
    ${w.datum ? `<span class="n" aria-label="${plural(tageBis(w.datum), tr('1 day to go'), tr('{n} days to go', { n: tageBis(w.datum) }))}">${tageBis(w.datum)}</span>` : `<span class="arrow" aria-hidden="true">→</span>`}</a>` : ''}
  ${hatProfil() ? '' : `<a class="card link profil-tipp" href="#settings"><b>${tr('Which elections matter to you?')}</b>
    <span class="meta">${tr('Set up profile')} →</span></a>`}
  ${demoHinweis()}`;
}

const wischen = () => `<p class="hint">${tr('Swipe sideways to change section.')}</p>`;

export function viewStart(param) {
  const story = param === 'rundgang' || !L.wieder ? geschichte() : '';
  if (!story) return `<div class="landing">${einstiegKnapp()}
    <div class="alltag">${alltag(false)}
      <a class="rundgang" href="#start/rundgang"><span><b>${tr('How Fundstelle works')}</b><span>${tr('From the stack to the line.')}</span></span> <span aria-hidden="true">→</span></a>
      ${wischen()}</div></div>`;
  return `<div class="landing">${einstieg()}${story}
    <section class="szene selbst"><div class="spalte"><h2>${tr('Now look it up yourself.')}</h2>
      <form class="search fragefeld" data-form="startfrage" role="search">
        <label class="sr-only" for="start-q2">${tr('Ask your own question')}</label>
        <input id="start-q2" name="q" type="search" value="${esc(S.frage)}" placeholder="${tr('e.g. Which party wants more for homeless people?')}" autocomplete="off" maxlength="200">
        <button class="btn primary">${tr('Ask')}</button>
      </form></div></section>
    <div class="alltag">${alltag(true)}</div>
    <section class="lehrkraefte"><div><h2>${tr('For lessons')}</h2>
      <p>${tr('Every documented passage names party and source, with the PDF page for election programmes, and can be checked in the original. The prepared questions can be read without signing in.')}</p>
      ${kiHinweis()}</div>${wischen()}</section></div>`;
}
