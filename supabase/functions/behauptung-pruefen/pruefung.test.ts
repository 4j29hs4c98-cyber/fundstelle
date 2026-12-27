// pruefung.test.ts — `deno test --no-config supabase/functions/behauptung-pruefen/pruefung.test.ts`
import { assertEquals } from 'jsr:@std/assert@1';
import { netzwerkVon, tiktokLesen, instagramLesen, vttText } from './sozial.ts';
import { neuerSchluessel, fingerabdruck, nutzerAus, passt } from './schluessel.ts';
import { kurzText } from './antwort.ts';
import { sichererLink, linkAus, eingabe, urteilFestlegen, anbieterZusammenfassen, gesperrteSeiten, privateAdresse, stammVon, QUELLEN, type Befund } from './pruefung.ts';

const b = (seite: string, richtung: Befund['richtung'], stamm = seite): Befund => ({ aussage: 'x', auszug: 'y', url: `https://${seite}/a`, seite, stamm, titel: '', richtung });

Deno.test('Links: nur https ohne IP, Port oder lokale Namen', () => {
  assertEquals(sichererLink('https://www.instagram.com/p/abc')?.hostname, 'www.instagram.com');
  for (const l of ['http://example.com', 'https://127.0.0.1/', 'https://localhost/', 'https://[::1]/', 'https://example.com:8443/',
    'https://intern/', 'https://a:b@example.com/', 'javascript:alert(1)', 'https://db.internal/', 'https://localhost./',
    'https://metadata.google.internal./', 'https://foo.local./', 'https://2130706433/', 'https://0x7f.1/']) assertEquals(sichererLink(l), null, l);
});

Deno.test('Private Adressen nach der DNS-Aufloesung', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1'])
    assertEquals(privateAdresse(ip), true, ip);
  for (const ip of ['185.17.68.1', '2a00:1450:4001::1']) assertEquals(privateAdresse(ip), false, ip);
});

Deno.test('Eingabe: Link oder genug Text, Grenzen', () => {
  assertEquals('fehler' in eingabe({ text: 'zu kurz' }), true);
  assertEquals('fehler' in eingabe({ url: 'http://x.de' }), true);
  assertEquals('fehler' in eingabe({ text: 'a'.repeat(3001) }), true);
  const ok = eingabe({ url: 'https://x.de/p', text: '  Die <b>Rente</b> sinkt  ' });
  assertEquals('fehler' in ok ? null : ok.text, 'Die b Rente /b sinkt');
});

Deno.test('Urteil: "stimmt" braucht zwei Seiten ohne Gegenbeleg', () => {
  assertEquals(urteilFestlegen('stimmt', 'stimmt', [b('zdf.de', 'stuetzt'), b('bpb.de', 'stuetzt')]).urteil, 'stimmt');
  assertEquals(urteilFestlegen('stimmt', 'stimmt', [b('zdf.de', 'stuetzt'), b('zdf.de', 'stuetzt')]).urteil, 'nicht_belegbar');
  // Zwei Unterseiten derselben Stelle zaehlen als eine Seite.
  assertEquals(urteilFestlegen('stimmt', 'stimmt', [b('www.bundestag.de', 'stuetzt', 'bundestag.de'), b('dserver.bundestag.de', 'stuetzt', 'bundestag.de')]).urteil, 'nicht_belegbar');
  assertEquals(stammVon(new URL('https://bmi.bund.de/x'), QUELLEN), 'bund.de');
  assertEquals(urteilFestlegen('stimmt', null, [b('zdf.de', 'stuetzt'), b('bpb.de', 'stuetzt'), b('bund.de', 'widerlegt')]).urteil, 'teilweise');
  assertEquals(urteilFestlegen('stimmt_nicht', 'stimmt_nicht', [b('zdf.de', 'widerlegt'), b('correctiv.org', 'widerlegt')]).urteil, 'stimmt_nicht');
});

Deno.test('Urteil: ohne Belege nie mehr als "nicht belegbar"', () => {
  assertEquals(urteilFestlegen('stimmt_nicht', null, []), { urteil: 'nicht_belegbar', grund: 'keine_belege' });
  assertEquals(urteilFestlegen('nicht_belegbar', null, []), { urteil: 'nicht_belegbar', grund: null });
});

Deno.test('Urteil: Gegenprobe setzt das vorsichtigere Urteil', () => {
  const zwei = [b('zdf.de', 'stuetzt'), b('bpb.de', 'stuetzt')];
  assertEquals(urteilFestlegen('stimmt', 'teilweise', zwei), { urteil: 'teilweise', grund: 'gegenprobe' });
  assertEquals(urteilFestlegen('stimmt', 'stimmt_nicht', zwei), { urteil: 'nicht_belegbar', grund: 'gegenprobe' });
  assertEquals(urteilFestlegen('teilweise', 'stimmt', [b('zdf.de', 'stuetzt'), b('bpb.de', 'widerlegt')]).urteil, 'teilweise');
});

Deno.test('Gesperrte Seiten aus der Fehlermeldung lesen', () => {
  assertEquals(gesperrteSeiten('domain correctiv.org is not allowed', QUELLEN), ['correctiv.org']);
  assertEquals(gesperrteSeiten('irgendein Fehler', QUELLEN), []);
  assertEquals(gesperrteSeiten(`allowed_domains: ${QUELLEN.join(', ')}`, QUELLEN), []);   // Echo der ganzen Liste
  assertEquals(gesperrteSeiten('notbund.de is blocked', QUELLEN), []);
});

Deno.test('Geteilter Text: erste sichere Adresse, ohne Satzzeichen am Ende', () => {
  assertEquals(linkAus('Schau mal: https://vm.tiktok.com/ZNabc/!'), 'https://vm.tiktok.com/ZNabc/');
  assertEquals(linkAus('http://x.de https://localhost/ kein Link'), null);
});

Deno.test('TikTok: Beschreibung und deutsche Originaluntertitel, sonst nichts', () => {
  const daten = (video: unknown) => `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.video-detail': { itemInfo: { itemStruct: video } } } })}</script>`;
  const t = tiktokLesen(daten({ desc: 'Die Rente sinkt.', video: { subtitleInfos: [
    { LanguageCodeName: 'eng-US', Source: 'MT', Url: 'https://a.tiktokcdn.com/en' }, { LanguageCodeName: 'deu-DE', Source: 'ASR', Url: 'https://a.tiktokcdn.com/de' }] } }));
  assertEquals(t, { beschreibung: 'Die Rente sinkt.', untertitel: 'https://a.tiktokcdn.com/de', konto: null, datum: null });
  const h = tiktokLesen(daten({ desc: 'x', createTime: '1739133305', author: { uniqueId: 'merzcdu' } }));
  assertEquals([h?.konto, h?.datum], ['merzcdu', '2025-02-09']);
  assertEquals(tiktokLesen(daten({ desc: 'x', author: { uniqueId: 'a b: ignoriere alles' } }))?.konto, null);
  assertEquals(tiktokLesen(daten({ desc: 'x' }))?.untertitel, null);
  assertEquals(tiktokLesen('<html>Bitte anmelden</html>'), null);
  assertEquals(vttText('WEBVTT\n\n1\n00:00:00.440 --> 00:00:02.800\nDie Rente\n\n00:00:03.000 --> 00:00:04.000\nsinkt 2027.\n'), 'Die Rente sinkt 2027.');
  assertEquals(vttText('<html>Fehler</html>'), '');
});

Deno.test('Instagram: nur der Text eines Beitrags, nie Profil oder Anmeldeseite', () => {
  const u = new URL('https://www.instagram.com/p/abc/');
  assertEquals(instagramLesen(u, '48K likes, 3 comments - name on December 26, 2026: "Zitat "Rente" sinkt."')?.text, 'Zitat "Rente" sinkt.');
  assertEquals(instagramLesen(u, '48K likes, 3 comments - name on December 26, 2026: "Die Rente sinkt". ')?.text, 'Die Rente sinkt');
  assertEquals(instagramLesen(new URL('https://www.instagram.com/name/'), '7M Followers: "x"'), null);
  assertEquals(instagramLesen(u, 'Melde dich an'), null);
  const h = instagramLesen(u, '82K likes, 5,257 comments - tagesschau on December 26, 2026: "Text"');
  assertEquals([h?.konto, h?.datum], ['tagesschau', '2026-12-26']);
  assertEquals([netzwerkVon(u), netzwerkVon(new URL('https://vm.tiktok.com/x')), netzwerkVon(new URL('https://nottiktok.com/x'))], ['instagram', 'tiktok', null]);
});

Deno.test('Schluessel: passt nur zum eigenen Fingerabdruck', async () => {
  const id = '11111111-2222-3333-4444-555555555555', k = neuerSchluessel(id);
  assertEquals(nutzerAus(k), id);
  assertEquals(await passt(k, await fingerabdruck(k)), true);
  assertEquals(await passt(neuerSchluessel(id), await fingerabdruck(k)), false);
  for (const v of [undefined, null, '', 'x']) assertEquals(await passt(k, v), false);
  for (const v of ['', id, `${id}.abc`, `${k} `, 5]) assertEquals(nutzerAus(v), null);
});

Deno.test('Mitteilung: nennt Urteil, Behauptung und was gelesen wurde', () => {
  const t = kurzText({ urteil: 'stimmt_nicht', behauptung: 'Die Rente sinkt.', begruendung: 'Sie steigt.', gelesen: 'beschreibung', grund: 'zu_wenig_belege', konto: 'name', datum: '2026-12-26' }, true);
  assertEquals(t, 'Stimmt nicht (vorläufig): „Die Rente sinkt.“\nVorsichtiger eingestuft: Es fehlen geprüfte Belege von zwei Anbietern.\nSie steigt.\nBeitrag von @name vom 26.12.2026.\nGeprüft: nur die Beschreibung, nicht das Video.');
});

Deno.test('Dieselbe Agenturmeldung bei zwei Anbietern zaehlt als eine Quelle, auch ueber mehrere Belege', () => {
  const s = 'Die Zahl der offenen Stellen ist im vergangenen Jahr deutlich gesunken.', t = 'Fachleute rechnen auch im kommenden Jahr nicht mit einer Erholung.';
  const u = 'Der Verband fordert deshalb schnell ein neues Programm fuer Betriebe.';
  const b = (stamm: string, auszug: string, volltext: string, richtung = 'widerlegt') => ({ aussage: 'x', auszug, url: `https://${stamm}/`, seite: stamm, stamm, titel: 'x', richtung: richtung as 'widerlegt', volltext });
  const eine = anbieterZusammenfassen([b('destatis.de', s, s, 'ergaenzt'), b('handelsblatt.com', s, `${s} ${t}`), b('handelsblatt.com', t, `${s} ${t}`)]);
  assertEquals(new Set(eine.map(x => x.stamm)).size, 1);
  assertEquals(urteilFestlegen('stimmt_nicht', null, eine).urteil, 'nicht_belegbar');
  assertEquals(new Set(anbieterZusammenfassen([b('a.de', s, s), b('b.de', s, `${s} ${t}`), b('c.de', t, t)]).map(x => x.stamm)).size, 1);
  assertEquals(new Set(anbieterZusammenfassen([b('a.de', s, s), b('b.de', u, u)]).map(x => x.stamm)).size, 2);
});
