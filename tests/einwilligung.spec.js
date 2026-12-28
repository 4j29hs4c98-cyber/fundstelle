// Einwilligung in die Speicherung im Konto. Der Kontoserver ist nachgebildet: kein echtes Konto, keine echten Daten.
import { test, expect } from '@playwright/test';

const HOST = 'https://konto.test';
const JA = { ja: true, am: '2026-12-28T10:00:00.000Z', fassung: '2026-12-28' };
let konto;

const teil = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const ab = () => Math.floor(Date.now() / 1000) + 36_000;
const nutzer = () => ({ id: konto.id, aud: 'authenticated', email: 'test@example.org', user_metadata: konto.meta });
const sitzung = () => ({ access_token: `${teil({ alg: 'HS256', typ: 'JWT' })}.${teil({ sub: konto.id, exp: ab() })}.eA`, refresh_token: 'r', token_type: 'bearer', expires_in: 36_000, expires_at: ab(), user: nutzer() });

async function server(route) {
  const req = route.request(), p = new URL(req.url()).pathname, m = req.method();
  const kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  const antwort = (json, status = 200, mehr = {}) => route.fulfill({ status, headers: { ...kopf, ...mehr }, contentType: 'application/json', body: JSON.stringify(json) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: kopf });
  if (p === '/auth/v1/signup') { konto.signup = req.postDataJSON(); konto.meta = konto.signup.data ?? {}; return antwort(sitzung()); }
  if (p === '/auth/v1/token') return antwort(sitzung());
  if (p === '/auth/v1/user') { if (m === 'PUT') Object.assign(konto.meta, req.postDataJSON().data); return antwort(nutzer()); }
  if (p === '/rest/v1/records') {
    if (m === 'POST') { konto.zeilen.push(...req.postDataJSON()); return antwort([], 201); }
    if (m === 'DELETE') { konto.geloescht += 1; if (!konto.loeschenKlemmt) konto.zeilen = []; return antwort([]); }
    if (m === 'HEAD') return route.fulfill({ status: 200, headers: { ...kopf, 'content-range': `*/${konto.zeilen.length}` } });
    return antwort([]);
  }
  return antwort([]);
}

test.beforeEach(async ({ page }) => {
  konto = { id: 'u1', frage: true, meta: {}, zeilen: [], geloescht: 0, signup: null, loeschenKlemmt: false };
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const SUPABASE_URL = '${HOST}';\nexport const SUPABASE_KEY = 'test';\n` }));
  await page.route(`${HOST}/**`, server);
  page.on('dialog', d => (konto.frage || !/other account|anderen Konto|another account/.test(d.message()) ? d.accept() : d.dismiss()));
});

const anmelden = page => page.addInitScript(s => localStorage.setItem('sb-konto-auth-token', JSON.stringify(s)), sitzung());
// Mit Fokus wie bei echter Bedienung: solange ein Feld den Fokus hat, zeichnet ein Abgleich die Seite nicht neu.
async function profilSpeichern(page) {
  const land = page.locator('[name=land]');
  await land.focus();
  await land.selectOption({ index: 3 });
  konto.gewaehlt = await land.inputValue();
  await page.click('[data-form=profil] button.primary');
  await expect(page.locator('.toast.show')).toContainText(/Profile saved|Profil gespeichert/);
}
const zustimmen = page => page.locator('[data-action=einwilligen]');
const widerrufen = page => page.locator('[data-action=einwilligung-widerrufen]');

async function neuesKonto(page, haken) {
  await page.goto('/#settings');
  const feld = page.locator('[data-form=sign-in] [name=einwilligung]');
  await expect(feld).not.toBeChecked(); // nie vorausgewaehlt
  await page.fill('[name=email]', 'test@example.org');
  await page.fill('[name=password]', 'geheim-geheim');
  if (haken) await feld.check();
  await page.click('[data-action=sign-up]');
  await expect(page.locator('[data-action=sign-out]')).toBeVisible();
}

test('Neues Konto mit Zustimmung: sie wird mit Datum gespeichert und der Abgleich laeuft', async ({ page }) => {
  await neuesKonto(page, true);
  expect(konto.signup.data.einwilligung).toMatchObject({ ja: true, fassung: JA.fassung });
  expect(Date.parse(konto.signup.data.einwilligung.am)).toBeGreaterThan(0);
  await profilSpeichern(page);
  await expect.poll(() => konto.zeilen.length).toBe(1);
});

test('Neues Konto ohne Zustimmung: das Konto besteht, aber nichts wird hochgeladen', async ({ page }) => {
  await neuesKonto(page, false);
  await expect(zustimmen(page)).toBeVisible();
  await profilSpeichern(page);
  await page.waitForTimeout(1200);
  expect(konto.zeilen).toHaveLength(0);
});

test('Bestehendes Konto: ein Hinweis fragt nach, erst die Zustimmung startet den Abgleich', async ({ page }) => {
  await anmelden(page);
  await page.goto('/#start');
  await page.locator('.toast.show .toast-action').click();
  await expect(page).toHaveURL(/#settings$/);
  await profilSpeichern(page);
  await page.waitForTimeout(800);
  expect(konto.zeilen).toHaveLength(0);
  await zustimmen(page).click();
  await expect.poll(() => konto.zeilen.length).toBe(1);
  expect(konto.meta.einwilligung.ja).toBe(true);
  await expect(zustimmen(page)).toHaveCount(0);
});

test('Widerruf loescht die Daten im Konto, laesst sie am Geraet und haelt den Abgleich an', async ({ page }) => {
  konto.meta = { einwilligung: JA };
  await anmelden(page);
  await page.goto('/#settings');
  await profilSpeichern(page);
  await expect.poll(() => konto.zeilen[0]?.data.land).toBe(konto.gewaehlt);
  await widerrufen(page).click();
  await expect(zustimmen(page)).toBeVisible();
  await expect(page.locator('.toast.show')).toContainText(/Deleted from your account|Aus Ihrem Konto gelöscht/);
  expect(konto.meta.einwilligung.ja).toBe(false);
  expect(konto.zeilen).toHaveLength(0);
  await expect(page.locator('[name=land]')).toHaveValue(konto.gewaehlt);
  await profilSpeichern(page);
  await page.waitForTimeout(800);
  expect(konto.zeilen).toHaveLength(0);
  await zustimmen(page).click(); // erneut zustimmen laedt alles wieder hoch
  await expect.poll(() => konto.zeilen.length).toBe(1);
});

test('Widerruf: bleiben Daten auf dem Server, sagt die App das', async ({ page }) => {
  konto.meta = { einwilligung: JA }; konto.loeschenKlemmt = true;
  await anmelden(page);
  await page.goto('/#settings');
  await profilSpeichern(page);
  await expect.poll(() => konto.zeilen.length).toBe(1);
  await widerrufen(page).click();
  await expect(page.locator('.toast.show')).toContainText(/could not be deleted|nicht gelöscht/);
  await expect(widerrufen(page)).toBeVisible();
});

test('Widerruf auf einem anderen Geraet: dieses Geraet laedt nichts mehr hoch', async ({ page }) => {
  konto.meta = { einwilligung: JA };
  await anmelden(page);
  await page.goto('/#settings');
  await expect(widerrufen(page)).toBeVisible();
  konto.meta = { einwilligung: { ...JA, ja: false } };
  await profilSpeichern(page);
  await expect(zustimmen(page)).toBeVisible();
  expect(konto.zeilen).toHaveLength(0);
});

test('Abgebrochenes Loeschen wird beim naechsten Oeffnen nachgeholt', async ({ page }) => {
  konto.meta = { einwilligung: { ...JA, ja: false } };
  konto.zeilen = [{ id: 'profil' }];
  await anmelden(page);
  await page.goto('/#settings');
  await expect.poll(() => konto.zeilen.length).toBe(0);
  await expect(zustimmen(page)).toBeVisible();
});

test('Neue Zustimmung von einem anderen Geraet: dieses Geraet laedt alles noch einmal hoch', async ({ page }) => {
  konto.meta = { einwilligung: JA };
  await anmelden(page);
  await page.goto('/#settings');
  await profilSpeichern(page);
  await expect.poll(() => konto.zeilen.length).toBe(1);
  konto.zeilen = []; // anderswo widerrufen und neu zugestimmt
  konto.meta = { einwilligung: { ...JA, am: '2026-12-29T10:00:00.000Z' } };
  await anmelden(page);
  await page.reload();
  await expect.poll(() => konto.zeilen.length).toBe(1);
});

for (const uebernehmen of [false, true]) {
  test(`Anderes Konto am selben Geraet: Daten werden ${uebernehmen ? 'nur auf Wunsch' : 'nicht ungefragt'} uebernommen`, async ({ page }) => {
    await anmelden(page); // erstes Konto, ohne Zustimmung
    await page.goto('/#settings');
    await expect(zustimmen(page)).toBeVisible();
    await profilSpeichern(page);
    Object.assign(konto, { id: 'u2', meta: { einwilligung: JA }, frage: uebernehmen });
    await anmelden(page);
    await page.reload();
    await expect(widerrufen(page)).toBeVisible();
    if (uebernehmen) await expect.poll(() => konto.zeilen.length).toBe(1);
    else { await page.waitForTimeout(1200); expect(konto.zeilen).toHaveLength(0); }
    await expect(page.locator('[name=land]')).toHaveValue(konto.gewaehlt); // am Geraet bleibt alles
  });
}
