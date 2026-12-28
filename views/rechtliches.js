// views/rechtliches.js — Impressum und Datenschutzerklaerung. Angaben und Texte stehen in rechtliches.js.
import { tr, getLang } from '../i18n.js';
import { esc } from '../core.js';
import { kopf } from './teile.js';
import { ANBIETER, VERANTWORTLICH, DATENSCHUTZ, STAND } from '../rechtliches.js';

const angabe = (wert, feld) => (wert ? esc(wert) : `<mark class="pruefen">[${feld} fehlt noch]</mark>`);
const anschrift = p => `<p>${angabe(p.name, 'Name')}<br>${angabe(p.strasse, 'Straße und Hausnummer')}<br>${angabe(p.ort, 'Postleitzahl und Ort')}</p>`;
const mail = () => `<p>E-Mail: ${ANBIETER.email ? `<a href="mailto:${esc(ANBIETER.email)}">${esc(ANBIETER.email)}</a>` : angabe('', 'E-Mail-Adresse')}</p>`;
const nurDeutsch = () => (getLang() === 'de' ? '' : tr('This text is available in German only.'));
const absatz = a => (Array.isArray(a) ? `<ul>${a.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : `<p>${esc(a)}</p>`);
const abschnitt = (titel, inhalt) => `<section class="panel"><h2>${esc(titel)}</h2>${inhalt}</section>`;

export const viewImpressum = () => `<div class="rechtliches" lang="de">${kopf('', 'Impressum', nurDeutsch())}
  ${abschnitt('Anbieter', anschrift(ANBIETER))}
  ${abschnitt('Kontakt', mail())}
  ${abschnitt('Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV', anschrift(VERANTWORTLICH.name ? VERANTWORTLICH : ANBIETER))}
  ${abschnitt('Über dieses Angebot', '<p>Fundstelle ist ein privates Projekt ohne Werbung. Es gehört zu keiner Partei und zu keiner Behörde. Viele Texte hat eine KI geschrieben. Maßgeblich ist immer das verlinkte Original.</p>')}</div>`;

export const viewDatenschutz = () => `<div class="rechtliches" lang="de">${kopf('', 'Datenschutz&shy;erklärung', nurDeutsch())}
  ${abschnitt('Wer verantwortlich ist', anschrift(ANBIETER) + mail())}
  ${DATENSCHUTZ.map(a => abschnitt(a.titel, a.text.map(absatz).join(''))).join('')}
  <p class="note small">Stand: ${esc(STAND)}</p></div>`;
