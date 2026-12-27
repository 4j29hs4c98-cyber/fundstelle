// sw-teilen.js — Teil des Service Workers (importScripts in sw.js): nimmt geteilte Beitraege an (manifest share_target) und
// prueft sie auf Wunsch, waehrend die App schon wieder zu ist. Das Ergebnis kommt als Mitteilung. Die Seite schickt dafuer
// Link, Anmeldung und fertig uebersetzte Texte; der Service Worker selbst kennt weder die Sprache noch die Anmeldung.
const TEILEN_SPEICHER = 'fundstelle-geteilt', TEILEN_EINGANG = './eingang.json', TEILEN_STAND = './geteilt.json', TEILEN_LOS_MS = 10_000;

const teilenLesen = async name => (await (await caches.open(TEILEN_SPEICHER)).match(name))?.json();
const teilenSchreiben = async (name, daten) => (await caches.open(TEILEN_SPEICHER)).put(name, new Response(JSON.stringify(daten), { headers: { 'Content-Type': 'application/json' } }));

// Android schickt den Beitrag als Formular. Er wird abgelegt und genau einmal von der Seite abgeholt (teilen.js), deshalb
// startet Neuladen nichts. Schickt eine fremde Webseite das Formular, wird nichts angenommen: Pruefungen kosten Geld.
async function teilenAnnehmen(req) {
  const fremd = req.referrer && !req.referrer.startsWith('about:') && new URL(req.referrer).origin !== self.location.origin;
  if (!fremd) {
    const f = await req.formData();
    const feld = k => String(f.get(k) ?? '').slice(0, 4000);
    await teilenSchreiben(TEILEN_EINGANG, { url: feld('url'), text: feld('text'), title: feld('title'), zeit: Date.now() });
  }
  return Response.redirect('./?geteilt#pruefen', 303);
}

async function teilenPruefen({ id, link, nutzer, frist, adresse, kopf, texte }) {
  const beginn = Date.now();
  const text = e => [`„${String(e.behauptung).slice(0, 160)}“`, texte.grund?.[e.grund], String(e.begruendung || '').slice(0, 240), texte.gelesen[e.gelesen]].filter(Boolean).join('\n');
  let stand = { id, link, nutzer, beginn, zeit: beginn, laeuft: true }, gemeldet = null;
  // Der neueste geteilte Beitrag gewinnt; ein aelterer, der spaeter fertig wird, steht trotzdem in seiner eigenen Mitteilung.
  const ablegen = async neu => {
    stand = { id, link, nutzer, beginn, zeit: Date.now(), ...neu };
    const da = await teilenLesen(TEILEN_STAND);
    if (!da || da.id === id || da.beginn <= beginn) await teilenSchreiben(TEILEN_STAND, stand);
  };
  const melden = (titel, body, laut = true) => self.registration.showNotification(titel, {
    body, tag: id, renotify: laut, silent: !laut, data: stand, icon: './icons/fundstelle-192.png' });
  await ablegen({ laeuft: true });
  let ergebnis = null, vorlaeufig = null, fehler = null;
  // Spaetestens 30 Sekunden nach dem Teilen kommt eine Mitteilung: das vorlaeufige Urteil oder dass noch geprueft wird.
  const uhr = setTimeout(() => {
    gemeldet = vorlaeufig?.urteil ?? 'offen';
    if (vorlaeufig) melden(`${texte.urteil[vorlaeufig.urteil]} (${texte.vorlaeufig})`, text(vorlaeufig));
    else melden(texte.nochNicht, texte.laeuftWeiter);
  }, Math.max(0, frist - beginn));
  try {
    const res = await fetch(adresse, { method: 'POST', headers: kopf, body: JSON.stringify({ url: link, schnell: true }) });
    if (!res.ok || !res.body) fehler = (await res.json().catch(() => ({}))).fehler;
    else {
      const leser = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = '';
      for (;;) {
        const { value, done } = await leser.read();
        rest += value || '';
        const zeilen = rest.split('\n'); rest = zeilen.pop();
        for (const z of zeilen.filter(Boolean)) {
          let e; try { e = JSON.parse(z); } catch { continue; }
          if (e.vorlaeufig && texte.urteil[e.vorlaeufig.urteil]) { vorlaeufig = e.vorlaeufig; await ablegen({ laeuft: true, ergebnis: vorlaeufig }); }
          if (e.ergebnis && texte.urteil[e.ergebnis.urteil]) ergebnis = e.ergebnis;
          if (e.fehler) fehler = e.fehler;
        }
        if (done) break;
      }
    }
  } catch (err) { console.error('Geteilten Beitrag pruefen', err); }
  clearTimeout(uhr);
  const grund = texte.fehler[fehler] ? fehler : 'abgebrochen';
  await ablegen(ergebnis ? { ergebnis } : { fehler: grund });
  // Bestaetigt die Gegenprobe das schon gemeldete Urteil, verschwindet nur leise das Wort "vorlaeufig".
  if (ergebnis) await melden(texte.urteil[ergebnis.urteil], text(ergebnis), gemeldet !== ergebnis.urteil);
  else await melden(texte.keinErgebnis, texte.fehler[grund]);
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ art: 'geteilt-neu' });
}

// Erst "bereit", dann wartet der Service Worker auf "los". So startet nie beides: die Pruefung hier und die in der Seite.
self.addEventListener('message', e => {
  const kanal = e.ports[0];
  if (e.data?.art !== 'geteilt-pruefen' || !kanal) return;
  e.waitUntil(new Promise(ok => {
    const aufgeben = setTimeout(ok, TEILEN_LOS_MS);
    kanal.onmessage = () => { clearTimeout(aufgeben); teilenPruefen(e.data).then(ok, err => { console.error('Geteilten Beitrag pruefen', err); ok(); }); };
    kanal.postMessage('bereit');
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    if (e.notification.data) await teilenSchreiben(TEILEN_STAND, e.notification.data); // genau der angetippte Beitrag
    const offen = (await self.clients.matchAll({ type: 'window' }))[0];
    if (!offen) { await self.clients.openWindow('./#pruefen'); return; }
    offen.postMessage({ art: 'geteilt-zeigen' });
    await offen.focus();
  })());
});
