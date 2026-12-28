// sync.js — cloud sync with Supabase (table public.records, see supabase/migrations/001_records.sql).
// Cloud sync with Supabase. Local data stays the source of truth;
// changes go up when online, and newer changes from other devices come down.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

let client = null, hooks = null, timer = null, running = false, again = false, channel = null;
export const status = { user: null, state: 'off', last: null, error: null };
export const getClient = () => client;

// Profil und Fragen koennen politische Interessen verraten. Ins Konto kommen sie nur mit ausdruecklicher Einwilligung
// (Art. 9 DSGVO). Sie steht mit Datum am Konto. Aendert sich ihr Text wesentlich, neue FASSUNG setzen und neu fragen.
const FASSUNG = '2026-12-28';
const erklaerung = ja => ({ einwilligung: { ja, am: new Date().toISOString(), fassung: FASSUNG } });
export const einwilligung = () => status.user?.user_metadata?.einwilligung ?? null;
export const darfSpeichern = () => einwilligung()?.ja === true;
// Die Sitzung im Browser kann veraltet sein, etwa nach einem Widerruf auf einem anderen Geraet. Es gilt der Server.
async function erlaubt() {
  const vorher = darfSpeichern();
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  status.user = data.user;
  if (vorher !== darfSpeichern()) await client.auth.refreshSession();
  return darfSpeichern();
}
const merken = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const gemerkt = k => { try { return localStorage.getItem(k); } catch { return null; } };
// Loescht nach einem Widerruf alles im Konto und zaehlt nach. Jedes Geraet macht das je Widerruf einmal: So wird ein
// abgebrochenes Loeschen nachgeholt, und was ein anderes Geraet im selben Moment noch hochgeladen hat, verschwindet auch.
async function loeschen(nutzer) {
  const { am } = nutzer.user_metadata.einwilligung;
  if (gemerkt(`geloescht_${nutzer.id}`) === am) return;
  const geloescht = await client.from('records').delete().eq('user_id', nutzer.id);
  if (geloescht.error) throw geloescht.error;
  const rest = await client.from('records').select('id', { count: 'exact', head: true }).eq('user_id', nutzer.id);
  if (rest.error || rest.count !== 0) throw rest.error || new Error('records left after delete');
  merken(`geloescht_${nutzer.id}`, am);
}
// Vor dem ersten Abgleich: Wem gehoeren die Daten auf diesem Geraet, und gilt noch dieselbe Einwilligung wie beim letzten Mal?
// Nach einer neuen Einwilligung ist das Konto leer, also muss alles noch einmal hoch.
async function bestandKlaeren(nutzer) {
  const { am } = nutzer.user_metadata.einwilligung;
  if (gemerkt(KONTO) !== nutzer.id) { await hooks.fremdeDaten(); merken(KONTO, nutzer.id); }
  if (gemerkt(`abgleich_${nutzer.id}`) === am) return;
  try { localStorage.removeItem(pullKey()); } catch {}
  await hooks.neuHochladen();
  merken(`abgleich_${nutzer.id}`, am);
}
// Konto, dem die Daten auf diesem Geraet gehoeren: das erste, das sich hier angemeldet hat.
const KONTO = 'datenKonto';
function kontoMerken() {
  if (gemerkt(KONTO)) return;
  let frueher = null; try { frueher = Object.keys(localStorage).find(k => k.startsWith('lastPull_'))?.slice('lastPull_'.length); } catch {}
  merken(KONTO, frueher || status.user.id);
}
export async function einwilligen() {
  const { data, error } = await client.auth.updateUser({ data: erklaerung(true) });
  if (error) throw error;
  status.user = data.user;
  await syncNow();
}
// Erst der Widerruf, dann das Loeschen: so kann kein Geraet dazwischen etwas nachreichen.
export async function widerrufen() {
  const { data, error } = await client.auth.updateUser({ data: erklaerung(false) });
  if (error) throw error;
  status.user = data.user;
  while (running) await new Promise(r => { setTimeout(r, 100); });
  await loeschen(data.user);
  unsubscribe();
  status.state = 'ohne-einwilligung';
  hooks.onStatus();
}
// Erfuellt, sobald feststeht, ob es eine Verbindung gibt. Bis dahin liefert getClient() null.
let feststeht;
export const bereit = new Promise(r => { feststeht = r; });

// Die Bibliothek kommt von einem fremden Server. Sie wird erst nach dem ersten Zeichnen eingebunden, damit die App auch
// startet, wenn er nicht antwortet. Die Adresse mit fester Version steht in index.html.
const LADEN_HOECHSTENS = 15000; // danach laeuft die App ohne Verbindung weiter, bis sie neu geladen wird
const BIBLIOTHEK = document.querySelector('link[rel="preload"][as="script"]')?.href;
const bibliothekLaden = () => new Promise(fertig => {
  if (window.supabase?.createClient) { fertig(); return; }
  const s = document.createElement('script');
  s.src = BIBLIOTHEK;
  s.onload = s.onerror = () => fertig();
  document.head.append(s);
  setTimeout(fertig, LADEN_HOECHSTENS);
});

export async function init(h) {
  hooks = h;
  if (!SUPABASE_URL || !SUPABASE_KEY) { status.state = 'off'; feststeht(); hooks.onStatus(); return; } // local-only mode
  // A password-reset link brings tokens (or an error) in the address; read it before Supabase clears it.
  const ankunft = location.hash, hash = new URLSearchParams(ankunft.slice(1));
  const isRecovery = hash.get('type') === 'recovery';
  const linkError = hash.get('error_description');
  status.state = 'connecting';
  hooks.onStatus();
  await bibliothekLaden();
  if (!window.supabase?.createClient) { status.state = 'unavailable'; feststeht(); hooks.onStatus(); return; }
  // Wer waehrend des Ladens schon weitergetippt hat, darf den Anmeldelink nicht verlieren.
  if (hash.has('access_token') && location.hash !== ankunft) history.replaceState(history.state, '', ankunft);
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  feststeht();
  try { status.last = localStorage.getItem('lastSync'); } catch {}
  const { data: { session } } = await client.auth.getSession();
  status.user = session?.user || null;
  status.state = status.user ? 'idle' : 'signed-out';
  hooks.onStatus();
  if (linkError) { history.replaceState(null, '', location.pathname + '#more'); hooks.onLinkError(linkError); }
  if (isRecovery && status.user) hooks.onRecovery();
  client.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY' && !isRecovery) hooks.onRecovery();
    const before = status.user?.id;
    status.user = s?.user || null;
    if (!status.user) status.state = 'signed-out';
    else if (status.state === 'signed-out') status.state = 'idle';
    hooks.onStatus();
    if (status.user && status.user.id !== before) { unsubscribe(); subscribe(); setTimeout(syncNow, 0); }
    if (!status.user) unsubscribe();
  });
  window.addEventListener('online', () => syncNow());
  window.addEventListener('offline', () => { if (status.user) { status.state = 'offline'; hooks.onStatus(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  if (status.user) { subscribe(); syncNow(); }
}

// Live updates: the database tells this device when another device changed something.
function subscribe() {
  if (channel || !darfSpeichern() || !client.channel) return;
  channel = client.channel(`records-${status.user.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${status.user.id}` }, () => schedule(500))
    .subscribe();
}
function unsubscribe() {
  if (channel) { client.removeChannel(channel); channel = null; }
}

// Called after every change in the app: sync almost right away.
// The short wait groups quick taps (e.g. checking off 3 habits) into one upload.
export function schedule(delay = 300) {
  if (!status.user) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, delay);
}

const pullKey = () => `lastPull_${status.user.id}`;

async function ohneEinwilligung() {
  unsubscribe();
  if (einwilligung()) await loeschen(status.user); // widerrufen, nicht nur unentschieden
  running = false; again = false; status.state = 'ohne-einwilligung'; hooks.onStatus();
}

export async function syncNow() {
  if (!client || !status.user) return;
  if (!navigator.onLine) { status.state = 'offline'; hooks.onStatus(); return; }
  if (running) { again = true; return; }
  running = true; status.state = 'syncing'; status.error = null; hooks.onStatus();
  try {
    kontoMerken();
    if (!darfSpeichern() && !await erlaubt()) { await ohneEinwilligung(); return; }
    const uid = status.user.id;
    await bestandKlaeren(status.user);
    subscribe();
    // 1. Pull everything changed since last time (5 min overlap covers clock differences).
    let since = '1970-01-01T00:00:00.000Z';
    try { since = localStorage.getItem(pullKey()) || since; } catch {}
    const from = new Date(new Date(since).getTime() - 5 * 60000).toISOString();
    const incoming = [];
    for (let off = 0; ; off += 1000) {
      const { data, error } = await client.from('records').select('id,kind,data,updated_at,deleted')
        .gt('updated_at', from).order('updated_at').range(off, off + 999);
      if (error) throw error;
      incoming.push(...data);
      if (data.length < 1000) break;
    }
    let maxSeen = since;
    for (const r of incoming) {
      r.updated_at = new Date(r.updated_at).toISOString();
      if (r.updated_at > maxSeen) maxSeen = r.updated_at;
    }
    if (incoming.length) await hooks.applyRemote(incoming);

    // 2. Push local changes that haven't been uploaded yet.
    const pending = hooks.pending();
    if (pending.length && !await erlaubt()) { await ohneEinwilligung(); return; }
    for (let i = 0; i < pending.length; i += 500) {
      const chunk = pending.slice(i, i + 500);
      const { error } = await client.from('records').upsert(
        chunk.map(r => ({ id: r.id, user_id: uid, kind: r.kind, data: r.data, updated_at: r.updated_at, deleted: !!r.deleted })),
        { onConflict: 'user_id,id' });
      if (error) throw error;
      await hooks.markSynced(chunk);
    }
    if (pending.length && !await erlaubt()) { await ohneEinwilligung(); return; } // Widerruf waehrend des Hochladens
    status.last = new Date().toISOString();
    try { localStorage.setItem(pullKey(), maxSeen); localStorage.setItem('lastSync', status.last); } catch {}
    status.state = 'idle';
  } catch (e) {
    status.state = !status.user ? 'signed-out' : navigator.onLine ? 'error' : 'offline';
    status.error = e?.message || String(e);
  }
  running = false;
  hooks.onStatus();
  if (again) { again = false; syncNow(); }
}

export async function signIn(email, password) {
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signUp(email, password, zugestimmt) {
  const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname, data: zugestimmt ? erklaerung(true) : undefined } });
  if (error) throw error;
  return !!data.session; // true = signed in right away (email confirmation off)
}
export async function signOut() { await client.auth.signOut(); }

export async function resetPassword(email) {
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}
export async function updatePassword(password) {
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}

// Turn Supabase messages into plain language.
export function friendly(e) {
  const m = (e?.message || String(e)).toLowerCase();
  if (m.includes('invalid login')) return 'Wrong email or password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox and spam folder.';
  if (m.includes('rate limit')) return 'Too many emails right now. The free plan sends at most 2 per hour, so try again later.';
  if (m.includes('already registered')) return 'This email already has an account. Sign in, or use "Forgot password".';
  if (m.includes('should be different')) return 'The new password must be different from the old one.';
  if (m.includes('password should be at least') || m.includes('weak')) return 'Please choose a longer password (at least 8 characters).';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No connection. Try again when you are online.';
  return e?.message || 'Something went wrong. Try again.';
}
