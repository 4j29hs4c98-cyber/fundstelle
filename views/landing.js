// views/landing.js — "Vom Stapel zur Zeile": die Geschichte auf dem Start. Reine Funktionen, die HTML liefern.
// Bewegung und Auswahl macht landing.js. Was ein Neuzeichnen ueberleben muss, steht in L (einmal je Seitenaufruf).
// Alle Angaben kommen aus content.js, hier steht keine Seitenzahl und kein Zitat fest im Text.
import { tr, LOC } from '../i18n.js';
import { esc } from '../core.js';
import { C, frage, partei, positionVon, abstimmungenZuFrage } from '../content.js';
import { haltung, stimme, datum, parteiFarbe, pdfSeite, safeUrl, extLink, seitenLink, ZEIGE_KI_HINWEIS } from './teile.js';

const TEMPOLIMIT = '78ea7679-24e0-45ea-9a4d-63cdeb2ad29f';
const MIETPREISBREMSE = 'c2fcc20d-f7ff-4f12-b03a-7a4dce5ba1f8';

// zufall: Programm, einmal je Seitenaufruf gezogen, damit keine Partei bevorzugt wird und ein Neuzeichnen nichts wechselt.
// wahl: das selbst gewaehlte Programm. film: Scroll-Fassung oder ruhige Fassung. wieder: war schon einmal hier.
export const L = { zufall: null, wahl: null, film: false, wieder: false, begruesst: false };

const alphabetisch = (a, b) => a.name.localeCompare(b.name, 'de');

// Ein Band je Programm: CDU und CSU verweisen auf dieselbe Datei und bilden deshalb ein gemeinsames.
export function baende() {
  const gruppen = C.programme.reduce((m, p) => {
    const k = p.url || p.partei;
    return m.set(k, [...(m.get(k) ?? []), p]);
  }, new Map());
  return [...gruppen.values()].map(g => {
    const parteien = g.map(p => partei(p.partei)).filter(Boolean).sort(alphabetisch);
    if (!parteien.length) return null;
    const pos = positionVon(parteien[0].id, TEMPOLIMIT);
    return { id: parteien[0].id, parteien, name: parteien.map(p => p.name).join('/'), titel: g[0].titel, url: g[0].url, pos: pos?.seite && pos.auszug ? pos : null };
  }).filter(Boolean).sort(alphabetisch);
}

export function gewaehlt(alle) {
  const mit = alle.filter(b => b.pos);
  if (!mit.some(b => b.id === L.zufall)) L.zufall = mit[Math.floor(Math.random() * mit.length)]?.id ?? null;
  return alle.find(b => b.id === (L.wahl ?? L.zufall)) ?? null;
}

const farben = b => b.parteien.map(p => `<i class="lf" style="--c:${parteiFarbe(p)}"></i>`).join('');
const linien = (n, von = 0) => Array.from({ length: n }, (_, i) => `<i style="width:${64 + (((i + von) * 17 + 11) % 36)}%"></i>`).join('');

// Szene 5: eine Seite von nahem. Beginnt der Auszug mitten im Satz, steht die Auslassung ausserhalb der Markierung.
export function nahBlatt(b) {
  if (!b.pos) return `<div class="lb-rand"><span>${tr('PDF page')}</span><b aria-hidden="true">–</b><span class="sr-only">${tr('none')}</span></div>
    <div class="lb-satz"><p class="lb-kopf"><b>${esc(b.name)}</b></p>
      <p class="lb-leer">${tr('For this programme no passage is recorded on this question. That does not mean there is none.')}</p></div>`;
  const mitten = /^\p{Ll}/u.test(b.pos.auszug);
  return `<div class="lb-rand"><span>${tr('PDF page')}</span><b${b.pos.seite > 99 ? ' class="lang"' : ''}>${esc(b.pos.seite)}</b></div>
    <div class="lb-satz"><p class="lb-kopf"><b>${esc(b.name)}</b> <span>${haltung(b.pos.haltung)}</span></p>
      <div class="lb-linien" aria-hidden="true">${linien(18)}</div>
      <blockquote class="lb-zitat">${mitten ? '[…] ' : ''}<mark>„${esc(b.pos.auszug)}“</mark></blockquote>
      <div class="lb-linien" aria-hidden="true">${linien(18, 5)}</div>
      <p class="lb-fuss">${tr('Grey lines stand for the rest of the page.')}</p></div>`;
}

// Ein Prozentzeichen im Dateinamen kann ungueltig kodiert sein, dann bleibt er, wie er ist.
const lesbar = s => { try { return decodeURIComponent(s); } catch { return s; } };

// Szene 7: die Adresse des Originals. Die Seitenzahl steckt in ihr, deshalb traegt genau dieser Teil die Markierung.
export function belegHtml(b) {
  const u = safeUrl(b.url), n = b.pos?.seite;
  if (!u) return `<p>${tr('No official programme PDF found yet.')}</p>`;
  const ziel = new URL(u);
  if (n) ziel.hash = `page=${n}`;
  const datei = lesbar(ziel.pathname.split('/').pop());
  return `<p class="lp-wer">${esc(b.name)}<span>${esc(b.titel)}</span></p>
    <p class="lp-adresse"><span>${esc(ziel.host)}/…/${esc(datei)}</span>${n ? `<mark>#page=${esc(n)}</mark>` : ''}</p>
    <a class="btn primary" href="${esc(ziel.href)}" target="_blank" rel="noopener">${n ? tr('Open the original on PDF page {n}', { n }) : tr('Open the original programme')} <span aria-hidden="true">↗</span></a>`;
}

// Text neben dem Blatt. Ohne belegte Stelle gibt es keine Zeile, dann sagt das auch die Ueberschrift.
export const nahWort = b => (b.pos
  ? `<h2>${tr('And then the line.')}</h2><p>${tr('Word for word, marked, with its PDF page. That is a Fundstelle.')}${L.wahl ? '' : ` ${tr('Chance picked this party. Another one can be chosen here.')}`}</p>`
  : `<h2>${tr('No line here.')}</h2><p>${tr('Where nothing is documented, nothing is marked. Another programme can be chosen here.')}</p>`);

const wort = (nr, titel, text) => `<div class="wort" data-wort="${nr}"><h2>${titel}</h2>${text}</div>`;

// Szenen 2 bis 5 teilen sich eine Buehne. Ohne Scroll-Fassung stehen sie in derselben Reihenfolge fertig untereinander.
function film(f, alle, jetzt) {
  const mit = alle.filter(b => b.pos), ohne = alle.filter(b => !b.pos);
  const parteien = alle.reduce((n, b) => n + b.parteien.length, 0);
  const paar = alle.find(b => b.parteien.length > 1);
  return `<section class="film${L.film ? ' film-an' : ''}" aria-label="${tr('How Fundstelle works')}"><div class="buehne">
    ${wort(2, tr('{n} election programmes from {m} parties.', { n: alle.length, m: parteien }),
      `<p>${paar ? `${tr('{a} and {b} share one.', { a: esc(paar.parteien[0].name), b: esc(paar.parteien[1].name) })} ` : ''}${tr('Nobody has to read all of it to find one answer.')}</p>`)}
    <div class="stapel" aria-hidden="true">${alle.map((b, i) => `<div class="band${b.pos ? '' : ' zu'}${b === jetzt ? ' gewaehlt' : ''}" data-band="${esc(b.id)}" style="--i:${i};--sp:${i % 5};--ze:${Math.floor(i / 5)};--x:${[0, 9, -5, 5, -9, 3, 10, -7, 6, -3][i % 10]}px">
      <div class="bandblatt"><b></b>${linien(11, i * 3)}</div><div class="ruecken">${farben(b)}<b>${esc(b.name)}</b><span>${tr('Election programme 2025')}</span></div></div>`).join('')}</div>
    ${wort(3, esc(f.frage), `<p>${tr('The same question for every programme. In {n} of {m}, Fundstelle has a documented passage.', { n: mit.length, m: alle.length })}</p>`)}
    ${wort(4, tr('Each opens at the right page.'), `<p>${tr('All the same size, from A to Z. The number is the PDF page.')}${ohne.length ? ` ${tr('No passage is recorded for {p}. That does not mean there is none.', { p: new Intl.ListFormat(LOC()).format(ohne.map(b => esc(b.name))) })}` : ''}</p>`)}
    <ol class="werk">${alle.map((b, i) => `<li data-band="${esc(b.id)}" style="--sp:${i % 5};--ze:${Math.floor(i / 5)}"><b>${esc(b.name)}</b>
      <span>${b.pos ? `<span class="sr-only">${tr('PDF page')} </span><span class="werk-n">${esc(b.pos.seite)}</span>` : tr('no passage')}</span></li>`).join('')}</ol>
    <div class="wort" data-wort="5">${nahWort(jetzt)}</div>
    <div class="nah">
      <div class="nah-blatt" id="nah-blatt" aria-live="polite">${nahBlatt(jetzt)}</div>
      <div class="nah-wahl" role="group" aria-label="${tr('Choose a programme')}">${alle.map(b => `<button type="button" data-id="${esc(b.id)}" aria-pressed="${b === jetzt}">${esc(b.name)}</button>`).join('')}</div>
    </div>
  </div></section>`;
}

// Szene 6: Parteien mit gemeinsamem Programm stimmen im Bundestag als eine Fraktion ab und stehen in einer Zeile.
function abstimmung(alle) {
  const a = abstimmungenZuFrage(MIETPREISBREMSE)[0];
  if (!a) return '';
  const zeilen = alle.map(b => ({ b, v: a.stimmen[b.id], pos: positionVon(b.id, MIETPREISBREMSE) })).filter(z => z.v);
  return `<section class="szene votum"><div class="spalte">
    <h2>${tr('Said and voted.')}</h2>
    <p class="lead">${tr('A second example with a different question: the rent brake. On {d} the Bundestag voted on extending it until the end of 2029. The question in Fundstelle goes further and asks whether it should apply beyond that. A yes in the vote and an against on the question can therefore both be true.', { d: datum(a.datum) })}</p>
    <div class="votum-kopf" aria-hidden="true"><span></span><span>${tr('Stance on the question in Fundstelle')}</span><span>${tr('Vote on extending it until the end of 2029')}</span></div>
    <ul class="votum-liste">${zeilen.map(({ b, v, pos }) => `<li><h3>${esc(b.name)}</h3>
      <div><span class="votum-label">${tr('Stance on the question in Fundstelle')}</span>${pos ? `<b>${haltung(pos.haltung)}</b><p>${esc(pos.text)}</p>
        <p class="votum-quelle">${pos.seite ? seitenLink(b.id, pos.seite, pdfSeite(pos.seite)) : pos.url ? extLink(pos.url, `${tr('Bundestag document')} <span aria-hidden="true">↗</span>`) : ''}</p>` : `<p>${tr('No documented passage')}</p>`}</div>
      <div><span class="votum-label">${tr('Vote on extending it until the end of 2029')}</span><b class="votum-stimme">${stimme(v[0])}</b></div></li>`).join('')}</ul>
    <p class="klein">${tr('Vote: {t}.', { t: esc(a.titel) })} ${extLink(a.url, `${esc(a.quelle)} <span aria-hidden="true">↗</span>`)}. ${tr('No vote is recorded for the other parties.')} ${tr('The short summaries were written by a KI.')}</p>
    <p><a class="weiter" href="#frage/${MIETPREISBREMSE}">${tr('All positions on the rent brake')} <span aria-hidden="true">→</span></a></p>
  </div></section>`;
}

const grund = jetzt => `<section class="szene grund"><div class="spalte grund-raster">
    <div><h2>${tr('A recommendation has to be believed. A page number can be checked.')}</h2>
      <p class="lead">${tr('Fundstelle recommends no party. It shows where something is written. Whoever doubts it opens the original and reads on.')}</p>
      <p><a class="weiter" href="#frage/${TEMPOLIMIT}">${tr('All positions on the speed limit')} <span aria-hidden="true">→</span></a></p></div>
    <div class="grund-beleg" id="beleg">${belegHtml(jetzt)}</div>
  </div></section>`;

// Szenen 2 bis 7. Fehlt das Beispiel in den geladenen Inhalten, entfaellt die Geschichte statt Luecken zu zeigen.
export function geschichte() {
  const f = frage(TEMPOLIMIT), alle = baende(), jetzt = gewaehlt(alle);
  return f && jetzt ? film(f, alle, jetzt) + abstimmung(alle) + grund(jetzt) : '';
}

// Der Satz zur fehlenden Pruefung durch Menschen haengt am selben Schalter wie in der uebrigen App (teile.js).
export const kiHinweis = () => `<p class="klein ki-hinweis"><b>${tr('Written by a KI.')}</b> ${tr('The texts on this page come from a KI. The quotes come word for word from the 2025 election programmes, a KI selected them.')}
  ${C.maschinell ? tr('A script compared wording and PDF page with the original.') : ''} ${ZEIGE_KI_HINWEIS && C.ungeprueft ? tr('People have not checked the selection yet.') : ''}</p>`;
