// Teilen aus Instagram und TikTok. Eigener kleiner Server mit nachgebildeter Pruefung, weil hier der Service Worker laeuft
// (in den uebrigen Tests ist er abgeschaltet) und keine echte, bezahlte Pruefung starten darf.
import { test, expect } from '@playwright/test';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const LINK = 'https://vm.tiktok.com/ZNabc123/';
const ERGEBNIS = { behauptung: 'Die Rente mit 70 wurde im Bundestag beschlossen.', urteil: 'stimmt_nicht', link_gelesen: true, gelesen: 'beschreibung',
  konto: 'beispiel', datum: '2026-12-20', grund: 'gegenprobe', begruendung: 'Einen solchen Beschluss gibt es nicht.', befunde: [] };
const SCHLUESSEL = `00000000-0000-4000-8000-000000000000.${'a'.repeat(64)}`;

test.use({ serviceWorkers: 'allow', permissions: ['notifications'] });
let server, basis, anfragen, zeilen;

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Teilen gibt es nur am Handy');
  anfragen = []; zeilen = [{ schritt: 'lesen' }, { ergebnis: ERGEBNIS }, { fertig: true }];
  server = http.createServer(async (req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    if (p === '/functions/v1/behauptung-pruefen') {
      let roh = ''; for await (const t of req) roh += t;
      anfragen.push({ kopf: req.headers, body: JSON.parse(roh) });
      if (anfragen.at(-1).body.aktion) return res.end(JSON.stringify({ schluessel: SCHLUESSEL }));
      for (const z of zeilen) { if (typeof z === 'number') await new Promise(ok => { setTimeout(ok, z); }); else res.write(`${JSON.stringify(z)}\n`); }
      return res.end();
    }
    if (p === '/auth/v1/logout') { res.writeHead(204); return res.end(); }
    const f = path.join(ROOT, p.endsWith('/') ? `${p}index.html` : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPEN[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    return res.end(p === '/config.js' ? `export const SUPABASE_URL = '${basis}';\nexport const SUPABASE_KEY = 'test';\n` : fs.readFileSync(f));
  });
  await new Promise(ok => { server.listen(0, ok); });
  basis = `http://localhost:${server.address().port}`;
  // Installierte App und angemeldetes Konto nachbilden.
  await page.addInitScript(() => {
    const echt = window.matchMedia.bind(window);
    window.matchMedia = q => (q.includes('standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : echt(q));
    window.close = () => { window.geschlossen = true; };
    const teil = o => btoa(JSON.stringify(o)).replace(/=+$/, '');
    const ab = Math.floor(Date.now() / 1000) + 36_000;
    localStorage.setItem('sb-localhost-auth-token', JSON.stringify({ access_token: `${teil({ alg: 'HS256', typ: 'JWT' })}.${teil({ sub: 'u1', exp: ab })}.eA`, refresh_token: 'r',
      token_type: 'bearer', expires_in: 36_000, expires_at: ab, user: { id: 'u1', email: 'test@example.org' } }));
  });
});
test.afterEach(() => { server?.closeAllConnections(); server?.close(); });

// Wie Android: der Beitrag kommt als Formular bei ./teilen an, das nur der Service Worker kennt.
async function teile(page) {
  await page.goto(`${basis}/#start`);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; while (!navigator.serviceWorker.controller) await new Promise(ok => { setTimeout(ok, 50); }); });
  await page.evaluate(text => {
    const f = Object.assign(document.createElement('form'), { method: 'POST', action: './teilen' });
    f.append(Object.assign(document.createElement('input'), { name: 'text', value: text }));
    document.body.append(f); HTMLFormElement.prototype.submit.call(f);
  }, `Schau mal: ${LINK}!`);
  await page.waitForURL(`${basis}/#pruefen`);
}
async function nurMitteilung(page) {
  await page.goto(`${basis}/#settings`);
  await page.click('[data-action=teilen][data-v=hinweis]');
  await expect(page.locator('[data-action=teilen][data-v=hinweis]')).toHaveAttribute('aria-pressed', 'true');
}
const mitteilungen = page => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => ({ titel: n.title, text: n.body })));

test('Teilen: die App oeffnet sich, prueft den Link sofort und genau einmal', async ({ page }) => {
  await teile(page);
  await expect(page.locator('#link-pruefung')).toContainText(/False|Stimmt nicht/, { timeout: 15000 });
  await expect(page.locator('#link-pruefung')).toContainText(/only the description|nur die Beschreibung/);
  await expect(page.locator('#link-pruefung')).toContainText('@beispiel');
  await expect(page.locator('#link-url')).toHaveValue(LINK);
  await page.reload();                                                         // Neuladen startet keine zweite Pruefung
  await expect(page.locator('#link-pruefung')).toBeVisible();
  await page.waitForTimeout(1000);
  expect(anfragen.map(a => a.body)).toEqual([{ url: LINK, schnell: true }]);
});

test('Teilen: vorlaeufiges Urteil steht schon da, waehrend die Gegenprobe laeuft', async ({ page }) => {
  zeilen = [{ schritt: 'lesen' }, { vorlaeufig: { ...ERGEBNIS, urteil: 'teilweise' } }, { schritt: 'gegenprobe' }, 3000, { ergebnis: ERGEBNIS }, { fertig: true }];
  await teile(page);
  const box = page.locator('#link-pruefung');
  await expect(box).toContainText(/Preliminary|Vorläufiges/, { timeout: 15000 });
  await expect(box).toContainText(/Partly true|Teilweise/);
  await expect(page.locator('[data-form=linkpruefen] button')).toBeDisabled();  // kein zweiter, bezahlter Lauf
  await expect(box).toContainText(/False|Stimmt nicht/);
  await expect(box).not.toContainText(/Preliminary|Vorläufiges/);
});

test('Teilen: im gewoehnlichen Browser startet keine bezahlte Pruefung von selbst', async ({ page }) => {
  await page.addInitScript(() => { window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); });
  await teile(page);
  await expect(page.locator('#link-url')).toHaveValue(LINK);
  await page.waitForTimeout(1500);
  expect(anfragen).toEqual([]);
});

test('Teilen als Mitteilung: prueft im Hintergrund, auch wenn die App zu ist, und zeigt das Ergebnis nach dem Tippen', async ({ page, context }) => {
  zeilen = [{ schritt: 'lesen' }, 2500, { ergebnis: ERGEBNIS }, { fertig: true }];
  await nurMitteilung(page);
  await teile(page);
  await expect(page.locator('#link-pruefung')).toContainText(/background|Hintergrund/, { timeout: 15000 });
  await expect.poll(() => page.evaluate(() => window.geschlossen)).toBe(true);
  await page.close();                                                          // die Seite ist weg, nur der Service Worker lebt
  await new Promise(ok => { setTimeout(ok, 3500); });
  const neu = await context.newPage();
  await neu.goto(`${basis}/#pruefen`);
  await expect.poll(() => mitteilungen(neu)).toHaveLength(1);
  const [m] = await mitteilungen(neu);
  expect(m.titel).toMatch(/False|Stimmt nicht/);
  expect(m.text).toContain('Rente mit 70');
  expect(m.text).toMatch(/more cautiously|vorsichtiger/);
  expect(m.text).toMatch(/only the description|nur die Beschreibung/);
  await expect(neu.locator('#link-pruefung')).toContainText(/False|Stimmt nicht/);
  expect(anfragen).toHaveLength(1);
});

test('Teilen als Mitteilung: scheitert die Pruefung, sagt die Mitteilung warum', async ({ page }) => {
  zeilen = [{ fehler: 'link_nicht_lesbar' }, { fertig: true }];
  await nurMitteilung(page);
  await teile(page);
  await expect.poll(() => mitteilungen(page), { timeout: 15000 }).toHaveLength(1);
  expect((await mitteilungen(page))[0].text).toMatch(/could not be opened|ließ sich nicht öffnen/);
});

test('Teilen als Mitteilung: die offene Seite bekommt das Ergebnis, nach dem Abmelden bleibt nichts stehen', async ({ page }) => {
  zeilen = [{ schritt: 'lesen' }, { vorlaeufig: ERGEBNIS }, 1500, { ergebnis: ERGEBNIS }, { fertig: true }];
  await nurMitteilung(page);
  await teile(page);
  const box = page.locator('#link-pruefung');
  await expect(box).toContainText(/background|Hintergrund/, { timeout: 15000 });
  await expect(box).toContainText(/False|Stimmt nicht/);
  await expect(box).not.toContainText(/background|Hintergrund/);
  expect(anfragen).toHaveLength(1);
  page.on('dialog', d => d.accept());
  await page.goto(`${basis}/#settings`);
  await page.click('[data-action=sign-out]');
  await expect(page.locator('[data-action=sign-out]')).toHaveCount(0);
  await page.goto(`${basis}/#pruefen`);
  await expect(box).not.toContainText(/False|Stimmt nicht/);
  expect(await page.evaluate(() => caches.has('fundstelle-geteilt'))).toBe(false);
});

test('Teilen auf iPhone und iPad: Schluessel anlegen zeigt ihn einmal und bietet den fertigen Kurzbefehl an', async ({ page }) => {
  await page.goto(`${basis}/#settings`);
  await page.click('[data-action=schluessel-neu]');
  await expect(page.locator('#teilen .kopierbar').first()).toHaveText(SCHLUESSEL);
  const datei = await page.request.get(new URL(await page.locator('#teilen a[download]').getAttribute('href'), `${basis}/`).href);
  expect((await datei.body()).subarray(0, 4).toString()).toBe('AEA1');         // von Apple signierter Kurzbefehl
  await page.reload();
  await expect(page.locator('#teilen')).toBeVisible();
  await expect(page.locator('#teilen')).not.toContainText(SCHLUESSEL);
});
