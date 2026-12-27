// teilen.js — ein Beitrag kommt ueber das Teilen-Menue (Android, manifest share_target) in die App. Je nach Einstellung
// prueft die offene App oder der Service Worker im Hintergrund (sw-teilen.js), der das Ergebnis als Mitteilung zeigt.
import { SUPABASE_KEY } from './config.js';
import { tr } from './i18n.js';
import { P, K, FUNKTION, setzen, pruefen, sitzung, geteiltesZeigen } from './pruefung.js';
import { pruefungZeichnen, URTEIL, FEHLER, GELESEN, GRUND } from './views/pruefen.js';

const SPEICHER = 'fundstelle-geteilt', EINGANG = './eingang.json', STAND = './geteilt.json';
const GILT_MS = 24 * 3600_000, EINGANG_MS = 60_000, LAEUFT_MS = 180_000, ANNAHME_MS = 3000, STAND_MS = 30_000;

// Android liefert den Link meist im Text, manchmal mit Begleitworten. Nur die erste https-Adresse zaehlt.
export function geteiltesLesen({ url = '', text = '', title = '' }) {
  const alles = [url, text, title].join(' ');
  const link = (alles.match(/https:\/\/[^\s<>"']+/)?.[0] ?? '').replace(/[.,;:!?)\]]+$/, '').slice(0, 2000);
  return { link, text: link ? '' : alles.trim().slice(0, 3000) };
}

// Kommt die App aus dem Teilen-Menue (?geteilt)? Dann die Adresse saeubern und merken, bis wann der erste Stand dastehen muss.
export function geteiltesErwartet() {
  if (!new URLSearchParams(location.search).has('geteilt')) return null;
  history.replaceState(null, '', `${location.pathname}#pruefen`);
  return Date.now() + STAND_MS;
}

const lesen = async name => (await (await caches.open(SPEICHER)).match(name))?.json();

export const hinweisMoeglich = () => 'serviceWorker' in navigator && 'Notification' in window;
export function hinweisAn() {
  let an = false; try { an = localStorage.getItem('teilen') === 'hinweis'; } catch {}
  return an && hinweisMoeglich() && Notification.permission === 'granted';
}
export async function hinweisSetzen(an) {
  if (an && (!hinweisMoeglich() || await Notification.requestPermission() !== 'granted')) return false;
  try { localStorage.setItem('teilen', an ? 'hinweis' : 'app'); } catch { return false; }
  return true;
}

const uebersetzt = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tr(v)]));

async function anHintergrund(link, frist, { token, nutzer }) {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(ok => { setTimeout(ok, ANNAHME_MS); })]);
  if (!reg?.active) return false;
  const kanal = new MessageChannel();
  const bereit = new Promise(ok => { kanal.port1.onmessage = () => ok(true); setTimeout(() => ok(false), ANNAHME_MS); });
  reg.active.postMessage({ art: 'geteilt-pruefen', id: crypto.randomUUID(), link, nutzer, frist, adresse: FUNKTION,
    kopf: { Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    texte: { urteil: uebersetzt(URTEIL), fehler: uebersetzt(FEHLER), gelesen: uebersetzt(GELESEN), grund: uebersetzt(GRUND), vorlaeufig: tr('preliminary'),
      nochNicht: tr('Not settled yet'), laeuftWeiter: tr('The check is still running. You will get another notification.'), keinErgebnis: tr('Your shared post could not be checked') } }, [kanal.port2]);
  if (!await bereit) return false; // ohne "los" faengt der Service Worker nicht an
  kanal.port1.postMessage('los');
  return true;
}

const alsApp = () => matchMedia('(display-mode: standalone)').matches;

export async function geteiltesPruefen(frist) {
  const eingang = await lesen(EINGANG).catch(() => null);
  if (!eingang || Date.now() - eingang.zeit > EINGANG_MS) return;
  await (await caches.open(SPEICHER)).delete(EINGANG);
  const { link, text } = geteiltesLesen(eingang);
  Object.assign(P, { url: link, text });
  // Ohne Link oder im gewoehnlichen Browser startet nichts von selbst, denn jede Pruefung kostet Geld.
  if (!link || !alsApp()) { pruefungZeichnen(true); return; }
  // Ab jetzt gilt die Pruefung als laufend: der Knopf ist gesperrt, ein Tipp startet keine zweite.
  setzen('laeuft', { schritt: 'lesen' }); pruefungZeichnen(true);
  setTimeout(() => { if (P.status === 'laeuft' && !P.ergebnis) { P.langsam = true; pruefungZeichnen(); } }, frist - Date.now());
  if (hinweisAn()) {
    const s = await sitzung();
    if (s.token && await anHintergrund(link, frist, s)) {
      setzen('hintergrund'); pruefungZeichnen(true);
      window.close(); // Android kehrt damit zu Instagram oder TikTok zurueck; geht es nicht, steht der Hinweis auf der Seite.
      return;
    }
  }
  await pruefen(link, '', () => pruefungZeichnen(), { schnell: true });
}

// Stand der Pruefung im Hintergrund zeigen. angetippt: jemand kommt von der Mitteilung, dann ersetzt er auch ein aelteres Ergebnis.
export async function letztesZeigen(angetippt = false) {
  if (!('caches' in window)) return;
  try {
    const d = await lesen(STAND), { nutzer } = await sitzung();
    if (!d || !nutzer || d.nutzer !== nutzer || Date.now() - d.zeit > GILT_MS) return;
    if (P.status === 'laeuft' || (!angetippt && !['leer', 'hintergrund'].includes(P.status))) return;
    const verwaist = d.laeuft && Date.now() - d.zeit > LAEUFT_MS; // das Geraet hat den Service Worker beendet
    if (geteiltesZeigen(verwaist ? { link: d.link, fehler: 'abgebrochen' } : d)) pruefungZeichnen(true);
  } catch (err) { console.error('Letzte Pruefung', err); }
}

// Beim Abmelden: weder Schluessel noch letzte Pruefung bleiben fuer die naechste Person auf dem Geraet.
export async function geteiltesVergessen() {
  Object.assign(K, { schluessel: null, fehler: false });
  Object.assign(P, { url: '', text: '' }); setzen('leer');
  if ('caches' in window) await caches.delete(SPEICHER);
}
