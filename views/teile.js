// views/teile.js — Bausteine, die mehrere Bildschirme teilen. Reine Funktionen, die HTML liefern.
import { tr, LOC } from '../i18n.js';
import { esc, list, S } from '../core.js';
import { C } from '../content.js';

export const pfeil = '<span class="arrow" aria-hidden="true">→</span>';

// Bewusst wertfreie Bezeichner. Die Oberflaeche faerbt sie nicht ein: gruen und rot wuerden gut und schlecht bedeuten.
const HALTUNG = { dafuer: 'In favour', dagegen: 'Against', teilweise: 'In part', keine_angabe: 'No statement' };
const STIMME = { ja: 'Yes', nein: 'No', enthaltung: 'Abstained' };
const ROLLE = { koalition: 'in government', opposition: 'in opposition' };
export const haltung = h => (HALTUNG[h] ? tr(HALTUNG[h]) : esc(h));
// Haltung nie allein im Raum: immer mit Beschriftung, wessen Haltung zu welcher Frage gemeint ist.
export const haltungZeile = (h, wer) => `<p class="haltung-zeile"><span class="hz-label">${wer ? tr('Stance of {p}', { p: esc(wer) }) : tr('Stance')}</span>
  <span class="stance">${haltung(h)}</span></p>`;
export const stimme = s => (STIMME[s] ? tr(STIMME[s]) : esc(s));

// Links aus der Datenbank nur als https. esc() allein liesse "javascript:..." durch.
export const safeUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch { return null; } };
export const extLink = (url, text) => { const u = safeUrl(url); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${text}</a>` : text; };
export const rolle = r => (ROLLE[r] ? tr(ROLLE[r]) : '');

// Parteizeichen: flache Pille in der Parteifarbe mit dem Kurznamen, fuer alle Parteien gleich. Farben nur als #RRGGBB,
// sonst koennte ein Wert aus der Datenbank eigenes CSS einschleusen. Textfarbe nach WCAG-Kontrast: dunkle oder weisse
// Schrift, je nachdem, was auf der Parteifarbe staerker absticht. Gleiche Regel fuer alle Parteien.
// Sobald ein offizielles Logo abgelegt ist (p.logo), erscheint es statt des Kurznamens.
const HEX = /^#[0-9a-f]{6}$/i;
const TEXT_DUNKEL = '#0B0B0C';
const kanal = v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const leuchte = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * kanal(n >> 16) + 0.7152 * kanal((n >> 8) & 255) + 0.0722 * kanal(n & 255); };
const DUNKEL_L = leuchte(TEXT_DUNKEL);
// Weiss (Leuchtdichte 1) gegen dunkle Schrift: die hoehere Kontrastquote gewinnt.
const istHell = h => { const l = leuchte(h); return (l + 0.05) / (DUNKEL_L + 0.05) > 1.05 / (l + 0.05); };
export const parteiFarbe = p => (HEX.test(p?.farbe ?? '') ? p.farbe : '#6E7076');
export function logo(p, klasse = '') {
  const f = parteiFarbe(p);
  const inhalt = p?.logo ? `<img src="${esc(p.logo)}" alt="">` : esc(p?.kuerzel ?? '?');
  return `<span class="logo ${klasse}" style="--c:${f};--t:${istHell(f) ? TEXT_DUNKEL : '#FFFFFF'}" aria-hidden="true">${inhalt}</span>`;
}
// Pille plus Name, ohne "CDU CDU": steht der Kurzname schon sichtbar in der Pille, bleibt der Name nur fuer
// Screenreader (die Pille selbst ist aria-hidden). Mit Logo-Bild oder abweichendem Namen bleibt er sichtbar.
const gleich = (a, b) => String(a ?? '').toLocaleLowerCase('de') === String(b ?? '').toLocaleLowerCase('de');
export function marke(p, klasse = 'klein', tag = 'span') {
  const sichtbar = p?.logo || !gleich(p?.name, p?.kuerzel);
  return `${logo(p, klasse)}<${tag}${sichtbar ? '' : ' class="sr-only"'}>${esc(p?.name ?? '')}</${tag}>`;
}
// Seitenzahl als Link in den Programm-Leser.
export const seitenLink = (parteiId, n, text) => `<a class="seite-link" href="#programm/${esc(parteiId)}/${esc(n)}">${text ?? seite(n)} <span aria-hidden="true">→</span></a>`;
export const termin = w => (w.datum ? datum(w.datum) : esc(w.zeitraum));

export const datum = iso => new Date(iso + 'T12:00:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric' });
export const seite = n => tr('Page {n}', { n });

// Pfad ueber tieferen Seiten: "Themen › Wohnen › Mietpreisbremse". Jede Stufe ist ein Link, die letzte ist die Seite selbst.
// Texte kommen roh herein und werden hier escaped. render.js liest den Pfad der Seite aus (fuer die Herkunft, s. unten).
export const pfad = (stufen, aktuell) => ({ pfad: stufen, aktuell });
// Vergleich, Programm-Leser und eigene Frage haengen sich an die Seite, von der man kam (S.herkunft, gesetzt in render.js).
// Ohne Herkunft, etwa nach dem Neuladen, gilt der Standardpfad.
export const herkunftPfad = (aktuell, standard) => pfad(S.herkunft?.length ? S.herkunft : standard, aktuell);
function pfadHtml({ pfad: stufen, aktuell }) {
  return `<nav class="pfad" aria-label="${tr('Path')}"><ol>${stufen.map(s => `<li><a href="${esc(s.href)}">${esc(s.text)}</a></li>`).join('')}
    <li aria-current="page"><span>${esc(aktuell)}</span></li></ol></nav>`;
}

export function kopf(eyebrow, titel, sub = '', zurueck = null) {
  const oben = zurueck?.pfad ? pfadHtml(zurueck) : zurueck ? `<a class="back" href="${esc(zurueck.href)}"><span aria-hidden="true">←</span> ${esc(zurueck.text)}</a>` : '';
  return `${oben}
  <header class="page-head">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${titel}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</header>`;
}

export const istGemerkt = frageId => list('merk').some(r => r.data.frage === frageId);
export function merkKnopf(frageId) {
  const an = istGemerkt(frageId);
  return `<button class="pin" data-action="merken" data-frage="${esc(frageId)}" aria-pressed="${an}" aria-label="${tr('Remember question')}">${an ? '★' : '☆'}</button>`;
}

// Hinweis, solange Inhalte nicht vom Team geprueft sind (KI-Zusammenstellung).
// Aufklappbar, damit der lange Text nicht jede Seite fuellt. Die Ueberschrift bleibt immer sichtbar.
// Hinweise "mit KI zusammengestellt, noch nicht geprueft": auf Wunsch von Lennox (10.11.2026) vorerst ausgeblendet.
// Vor einer Veroeffentlichung wieder einschalten (true), die Texte bleiben dafuer erhalten.
export const ZEIGE_KI_HINWEIS = false;
export const demoHinweis = () => (ZEIGE_KI_HINWEIS && C.ungeprueft ? `<details class="notice demo"><summary><b>${tr('Compiled by AI, not yet checked')}</b></summary>
  <p>${tr('The quotes come word for word from the parties’ programmes for the federal election 2025, with the page. An AI agent selected them and the team has not checked them yet. Open the original before you rely on a passage.')}</p>
  ${C.maschinell ? `<p class="meta">${tr('A script has compared every quote with the original PDF and found it word for word on the stated page. Whether the quote fits the question still needs a person.')}</p>` : ''}</details>` : '');
// PDF-Seite, nicht die gedruckte Seitenzahl: der Link oeffnet das PDF genau dort.
export const pdfSeite = n => tr('PDF page {n}', { n });
// Ausschussberichte geben Fraktionen nur in indirekter Rede wieder: dann keine Anfuehrungszeichen, sondern ein Hinweis.
export const istIndirekt = quelle => /indirekte Rede/i.test(quelle ?? '');
// Woertliches Zitat, die Zeilen mit dem Marker angestrichen. Der Text kommt roh herein und wird hier escaped.
export const zitat = text => `<blockquote class="auszug"><span class="zeile">„${esc(text)}“</span></blockquote>`;
export const auszugBlock = (auszug, quelle) => (istIndirekt(quelle)
  ? `<blockquote class="auszug indirekt"><span class="meta">${tr('Committee report, paraphrased:')}</span> ${esc(auszug)}</blockquote>`
  : zitat(auszug));
// Die Fundstelle: PDF-Seite gross in der Randspalte (.pos und .fund lassen dort Platz). href fuehrt in den Programm-Leser
// oder, mit extern, zum Original (nur https). Der Text bleibt "PDF-Seite 39", die Zahl ist nur anders gesetzt.
export function fundSeite(href, n, extern = false) {
  const text = esc(pdfSeite(n)).replace(String(n), `<b>${esc(n)}</b>`);
  const ziel = extern ? safeUrl(href) : href;
  if (!ziel) return `<span class="fund-seite">${text}</span>`;
  return `<a class="fund-seite" href="${esc(ziel)}"${extern ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
}
// Stelle ohne Seite im Programm (Antrag, Ausschussbericht, Wahl-O-Mat): der Rand sagt es, statt leer zu bleiben.
export const andereQuelle = () => `<span class="fund-seite ohne">${tr('Other source')}</span>`;
export const programmLink = (parteiId, n) => `#programm/${parteiId}/${n}`;
// Quelle einer Aussage: die PDF-Seite steht in der Randspalte und oeffnet den Programm-Leser, der Name der Quelle klein
// unter dem Text. Eine Web-Quelle oeffnet sich extern (nur https).
export function quelleZeile(parteiId, pos) {
  const text = esc(pos?.quelle ?? '');
  if (pos?.seite) return `<p class="src">${fundSeite(programmLink(parteiId, pos.seite), pos.seite)}${text ? tr('Source: {s}', { s: text }) : ''}</p>`;
  const inhalt = pos?.url ? extLink(pos.url, `${text} <span aria-hidden="true">↗</span>`) : text;
  return inhalt ? `<p class="src">${andereQuelle()}${tr('Source: {s}', { s: inhalt })}</p>` : '';
}

// Auf jeder Inhaltsseite: Stand, ob KI beteiligt war, und der Weg, einen Fehler zu melden.
export function herkunft(bezug) {
  const ki = C.ungeprueft ? tr('Compiled with AI, not yet checked by people.') : C.ki ? tr('Partly compiled with AI, checked by people.') : tr('Compiled by people.');
  const offen = S.melden === bezug;
  return `<footer class="herkunft">
    ${ZEIGE_KI_HINWEIS ? `<p class="meta">${ki} ${tr('As of {d}', { d: datum(C.stand) })}</p>` : ''}
    ${offen ? `<form class="stack melden" data-form="melden">
        <input type="hidden" name="bezug" value="${esc(bezug)}">
        <label>${tr('What is wrong here?')}<textarea id="melden-text" name="text" rows="3" minlength="3" maxlength="1000" required></textarea></label>
        <div class="row"><button class="btn primary">${tr('Send report')}</button><button type="button" class="btn" data-action="melden" data-bezug="">${tr('Cancel')}</button></div>
      </form>`
    : `<button class="btn" data-action="melden" data-bezug="${esc(bezug)}">${tr('Report an error')}</button>`}
  </footer>`;
}
