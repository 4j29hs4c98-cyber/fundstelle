// app.js — entry point: event routing, URL routing (#home, #settings), sync wiring, startup.
import * as db from './db.js';
import * as sync from './sync.js';
import { $, S, VIEWS, TABS, ALTE_ADRESSEN, toast } from './core.js';
import { tr, plural } from './i18n.js';
import { loadContent } from './content.js';
import { nachrichtenLaden } from './nachrichten.js';
import { render, bereich, applyLang, applyTheme } from './render.js';
import { actions, forms } from './actions.js';
import { syncLine } from './views/settings.js';
import { tippen } from './recherche.js';
import { rechercheZeichnen } from './views/vergleich-eigene.js';
import { vorhandenHtml } from './views/eigene.js';
import { vorschlaegeHtml } from './views/start.js';
import { geteiltesErwartet, geteiltesPruefen, letztesZeigen } from './teilen.js';

// Eigene Frage: beim Tippen recherchiert der Agent. Nur die Ergebnisbereiche werden neu gezeichnet, das Eingabefeld bleibt
// unberuehrt. Im Fragenfeld der Startseite erscheinen beim Tippen passende Fragen aus der App (ohne Recherche, ohne Kosten).
document.addEventListener('input', e => {
  if (e.target.id === 'eigen-frage') {
    tippen(e.target.value, rechercheZeichnen);
    const vorhanden = document.getElementById('vorhanden');
    if (vorhanden) vorhanden.innerHTML = vorhandenHtml(e.target.value);
  }
  if (e.target.id === 'start-q') { const el = document.getElementById('vorschlaege'); if (el) el.innerHTML = vorschlaegeHtml(e.target.value); }
});

document.addEventListener('click', async e => {
  // Eine Stufe im Pfad, die genau die vorige Seite ist: im Verlauf zurueck statt vorwaerts, damit die Seite an derselben
  // Stelle steht wie vorher (Scrollposition, siehe render.js).
  const stufe = e.target.closest('nav.pfad a, a.back');
  if (stufe && !e.metaKey && !e.ctrlKey && !e.shiftKey && stufe.getAttribute('href') === render.vorigeAdresse && history.length > 1) {
    e.preventDefault(); history.back(); return;
  }
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled || !actions[el.dataset.action]) return;
  e.preventDefault();
  try { await actions[el.dataset.action](el.dataset, el); } catch (err) { console.error(err); toast('Something went wrong. Try again.'); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]'); if (!f || !forms[f.dataset.form]) return;
  e.preventDefault();
  try { await forms[f.dataset.form](new FormData(f), f); f.reset(); } catch (err) { toast(err.message || 'Something went wrong. Try again.'); return; }
  render();
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'import-file' || !e.target.files[0]) return;
  try { // merge: newer version of each record wins (same rule as sync)
    const recs = JSON.parse(await e.target.files[0].text()).records || [];
    const merged = recs.filter(r => r?.id && r.kind && (!S.recs.get(r.id) || r.updated_at > S.recs.get(r.id).updated_at)).map(r => ({ ...r, synced: false, fremd: false }));
    merged.forEach(r => S.recs.set(r.id, r)); await db.putMany(merged); sync.schedule(); render(); toast(plural(merged.length, tr('Imported 1 item'), tr('Imported {n} items', { n: merged.length })));
  } catch { toast('That file is not a valid backup.'); }
});

// #frage/<id> -> view 'frage', param '<id>'. Unbekannte Adressen fuehren zum Start.
function route() {
  const [roh, ...rest] = location.hash.slice(1).split('/');
  // Alte Adressen der eigenen Frage: #eigene/<id> zeigt das gespeicherte Thema jetzt unter #recherche/<id>.
  if (roh === 'eigene') { location.replace(`#recherche${rest.length ? `/${rest.join('/')}` : ''}`); return; }
  const v = ALTE_ADRESSEN[roh] || roh;
  S.view = VIEWS.includes(v) ? v : 'start';
  try { S.param = rest.length ? decodeURIComponent(rest.join('/')) : null; } catch { S.param = null; } // kaputte Adresse wie #frage/%E0
  S.melden = null;
  render();
}
window.addEventListener('hashchange', route);

// Scrollposition je Verlaufseintrag merken (render.js stellt sie beim Zuruecknavigieren wieder her).
// Hoechstens alle 350 ms, denn Safari sperrt replaceState nach 100 Aufrufen in 30 Sekunden. Ein Klick schreibt sofort,
// damit beim Verlassen der Seite die letzte Position steht.
const POSITION_TAKT = 350;
let positionTimer = 0;
function positionMerken() {
  clearTimeout(positionTimer);
  positionTimer = 0;
  // Nur wenn die Seite dieser Adresse schon gezeichnet ist: zwischen Klick oder Zurueck und Zeichnen gehoert die Position noch der alten Seite.
  if (!history.state?.besucht || render.gezeichnet !== location.hash) return;
  try { history.replaceState({ ...history.state, y: Math.round(window.scrollY) }, ''); } catch {}
}
window.addEventListener('scroll', () => { positionTimer ||= setTimeout(positionMerken, POSITION_TAKT); }, { passive: true });
window.addEventListener('click', positionMerken, { capture: true });
// Scrollt die Person selbst, fasst render.js nicht mehr nach.
['wheel', 'touchstart', 'keydown'].forEach(t => window.addEventListener(t, () => { render.gescrollt = true; }, { passive: true }));

// Wischen nach links oder rechts wechselt den Bereich. Die Gesteuerung laeuft ueber den Hash,
// damit die Architektur des Kits (eine Ansicht in #main) unveraendert bleibt.
(function swipeNav() {
  let x0 = 0, y0 = 0, id = null, locked = null;
  const main = document.getElementById('main');
  // Vergroessert heisst: seitlich ziehen verschiebt den Ausschnitt und wechselt nicht den Bereich.
  const gezoomt = () => (window.visualViewport?.scale ?? 1) > 1.01;
  window.visualViewport?.addEventListener('resize', () => { main.style.touchAction = gezoomt() ? 'auto' : ''; });
  main.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !e.isPrimary || gezoomt() || e.target.closest('input, textarea, select')) { id = null; return; } id = e.pointerId; x0 = e.clientX; y0 = e.clientY; locked = null; });
  main.addEventListener('pointermove', e => {
    if (e.pointerId !== id || locked !== null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  });
  main.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    id = null;
    if (locked !== 'x' || Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy)) return;
    const i = TABS.indexOf(bereich());
    if (i < 0) return;
    const next = TABS[i + (dx < 0 ? 1 : -1)];
    if (next) location.hash = '#' + next;
  });
  main.addEventListener('pointercancel', () => { id = null; });
})();


const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
// Konten von vor dem 28.12.2026 haben noch nicht entschieden: einmal je Besuch darauf hinweisen, der Abgleich ruht so lange.
let erfragt = false;
function einwilligungErfragen() {
  if (erfragt || sync.status.state !== 'ohne-einwilligung' || sync.einwilligung()) return;
  erfragt = true;
  if (S.view !== 'settings') toast('Syncing is paused until you decide about storage in your account.', { action: 'Decide', duration: 10000, onAction: () => { location.hash = '#settings'; } });
}
const syncHooks = { // how sync talks to the app
  async applyRemote(rows) {
    const changed = rows.filter(r => !S.recs.get(r.id) || r.updated_at > S.recs.get(r.id).updated_at).map(r => ({ ...r, synced: true }));
    changed.forEach(r => S.recs.set(r.id, r));
    if (changed.length) { await db.putMany(changed); if (!typing()) render(); }
  },
  pending: () => [...S.recs.values()].filter(r => !r.synced && !r.fremd),
  async markSynced(rows) {
    const done = rows.map(r => S.recs.get(r.id)).filter((c, i) => c && c.updated_at === rows[i].updated_at);
    done.forEach(c => { c.synced = true; }); await db.putMany(done);
  },
  // Ein anderes Konto hat dieses Geraet benutzt: nie ungefragt uebernehmen. Abgelehntes bleibt als fremd nur auf dem Geraet.
  async fremdeDaten() {
    const alle = [...S.recs.values()];
    if (!alle.length) return;
    const uebernehmen = confirm(tr('This device holds data from another account. Save it in your account as well?'));
    alle.forEach(r => { r.fremd = !uebernehmen; r.synced = false; });
    await db.putMany(alle);
  },
  async neuHochladen() { const alle = [...S.recs.values()]; alle.forEach(r => { r.synced = false; }); await db.putMany(alle); },
  onStatus() { const dot = $('#sync-dot'); if (dot) { dot.dataset.state = sync.status.user ? sync.status.state : 'off'; dot.title = syncLine(); } if (S.view === 'settings' && !typing()) render(); einwilligungErfragen(); },
  onRecovery() {}, onLinkError(msg) { toast(msg); },
};

(async function start() {
  applyTheme(); applyLang();
  const geteilt = geteiltesErwartet(); // vor dem ersten Zeichnen: setzt die Adresse auf #pruefen
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data?.art === 'geteilt-neu') letztesZeigen();
      if (e.data?.art === 'geteilt-zeigen') { location.hash = '#pruefen'; letztesZeigen(true); }
    });
  }
  await db.open();
  (await db.loadAll()).forEach(r => S.recs.set(r.id, r));
  route();
  if (geteilt) geteiltesPruefen(geteilt); else if (S.view === 'pruefen') letztesZeigen(); // wartet selbst auf die Anmeldung
  await sync.init(syncHooks);
  // Redaktionelle Inhalte frisch laden; bis dahin (und offline) gilt der zuletzt geladene oder eingebaute Stand.
  if (await loadContent(sync.getClient()) && !typing()) render();
  if (await nachrichtenLaden(sync.getClient()) && !typing()) render();
  // Zurueck in der App: Schlagzeilen auffrischen (hoechstens alle 10 Minuten, siehe nachrichten.js).
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && await nachrichtenLaden(sync.getClient()) && !typing()) render(); });
})();
