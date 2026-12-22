// views/programm.js — Programm-Leser (MOCKUP): #programm/<partei>/<seite> zeigt eine Seite mit hervorgehobener
// Fundstelle, Blaettern und alle Fundstellen. Der Volltext liegt noch nicht in der App (Speicherplatz in Supabase
// ungeklaert); uebrige Zeilen sind Platzhalter. Ist das Original verlinkt, oeffnet es auf derselben Seite (#page=N).
import { tr } from '../i18n.js';
import { esc } from '../core.js';
import { partei, hatInhalt, programmVon, positionenAufSeite, fundstellenVon, frage } from '../content.js';
import { kopf, herkunftPfad, logo, pdfSeite, fundSeite, pfeil, safeUrl, demoHinweis } from './teile.js';

// Der Leser hat mehrere moegliche Eltern (Frage, Partei, Vergleich): der Pfad folgt der Seite, von der man kam.
const zurueck = p => herkunftPfad(p ? tr('Programme {name}', { name: p.name }) : tr('Programme'), [{ href: '#parteien', text: tr('Parties') }, ...(p ? [{ href: `#partei/${p.id}`, text: p.name }] : [])]);
const platz = (n, k) => Array.from({ length: k }, (_, i) => `<span class="platz" style="width:${70 + ((n * 7 + i * 13) % 28)}%"></span>`).join('');
const mitSeite = (u, n) => { const x = new URL(u); if (n) x.hash = `page=${n}`; return x.href; };
const original = (url, n) => { const u = safeUrl(url); return u ? `<a class="go" href="${esc(mitSeite(u, n))}" target="_blank" rel="noopener">${n ? tr('Open the original on PDF page {n}', { n }) : tr('Open the original programme')} ${pfeil}</a>` : ''; };

function echtesProgramm(p) {
  return `${kopf(tr('Programme'), `${logo(p)} ${esc(p.voll)}`, tr('Programme for the federal election 2025'), zurueck(p))}
  ${original(p.programm) || `<p class="note">${tr('No official programme PDF found yet.')}</p>`}
  <section class="notice"><b>${tr('Not in the app yet')}</b><p>${tr('Positions with page numbers follow once this programme has been read and checked. Until then the link opens the party’s own PDF.')}</p></section>`;
}

export function viewProgramm(param) {
  const [id, roh] = String(param ?? '').split('/');
  const p = partei(id);
  if (!p) return kopf(tr('Programme'), tr('This programme is not available.'), '', zurueck());
  const pr = programmVon(id);
  if (!hatInhalt(id) || !pr) return echtesProgramm(p);
  // Ohne bekannte Seitenzahl reicht das Blaettern bis zur letzten Fundstelle.
  const fund = fundstellenVon(id), max = Math.max(pr.seiten || 0, ...fund.map(s => s.seite), 1);
  const von = x => (pr.seiten ? tr('PDF page {n} of {m}', { n: x, m: max }) : pdfSeite(x));
  const n = Math.min(max, Math.max(1, parseInt(roh, 10) || fund[0]?.seite || 1));
  const stellen = positionenAufSeite(id, n);
  const blatt = `<div class="fund">${fundSeite(safeUrl(pr.url) ? mitSeite(safeUrl(pr.url), n) : null, n, true)}<article class="blatt" aria-label="${esc(pdfSeite(n))}">
      <p class="meta">${esc(pr.titel)} · ${von(n)}</p>
      ${platz(n, 4)}
      ${stellen.map(s => `<p><mark>${esc(s.auszug ?? s.text)}</mark></p>
        <p class="meta"><a href="#frage/${esc(s.frage)}">${esc(frage(s.frage)?.kurz ?? '')} ${pfeil}</a></p>`).join('')}
      ${platz(n + 3, stellen.length ? 3 : 6)}
    </article></div>`;
  return `${kopf(tr('Programme'), `${logo(p)} ${esc(p.voll ?? p.name)}`, esc(pr.titel), zurueck(p))}
  <nav class="blaettern" aria-label="${tr('Pages')}">
    ${n > 1 ? `<a class="btn" href="#programm/${esc(id)}/${n - 1}">← ${pdfSeite(n - 1)}</a>` : '<span></span>'}
    <b>${von(n)}</b>
    ${n < max ? `<a class="btn" href="#programm/${esc(id)}/${n + 1}">${pdfSeite(n + 1)} →</a>` : '<span></span>'}
  </nav>
  ${blatt}
  <p class="note small">${tr('Only the highlighted passage is quoted word for word from the programme, the grey lines stand for the rest of the page. Page numbers are those of the PDF.')}</p>
  <p class="row">${original(pr?.url, n)}</p>
  <h2 class="eyebrow section-label">${tr('Passages in this programme')}</h2>
  <div class="cards">${fund.map(s => `<a class="card link fund" href="#programm/${esc(id)}/${s.seite}">${fundSeite(null, s.seite)}<h3>${esc(frage(s.frage)?.kurz ?? '')}</h3>
    <span class="meta">${esc(s.text)}</span></a>`).join('') || `<p class="note">${tr('No positions recorded yet.')}</p>`}</div>
  ${demoHinweis()}`;
}
