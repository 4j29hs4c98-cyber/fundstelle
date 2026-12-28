// views/settings.js — theme, language, account/sync, backup.
import { tr, getLang } from '../i18n.js';
import * as sync from '../sync.js';
import { esc } from '../core.js';
import { WAHLARTEN, BUNDESLAENDER } from '../katalog.js';
import { themenSortiert } from '../content.js';
import { profil } from '../profil.js';
import { FUNKTION, K } from '../pruefung.js';
import { hinweisAn, hinweisMoeglich } from '../teilen.js';

// Profil: welche Wahlen und Themen interessieren. Start, Wahltermine und Vergleich richten sich danach.
function profilPanel() {
  const pr = profil();
  const box = (name, v, an, text) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(v)}"${an ? ' checked' : ''}> ${text}</label>`;
  return `<section class="panel"><h2>${tr('Your profile')}</h2>
    <p class="note small">${tr('Stays on your device and syncs only when you are signed in and have agreed.')}</p>
    <form class="stack" data-form="profil">
      <fieldset><legend>${tr('Which elections interest you?')}</legend>
        ${WAHLARTEN.map(w => box('art', w.id, pr.wahlarten.includes(w.id), tr(w.name))).join('')}</fieldset>
      <label>${tr('Your state')}<select name="land"><option value="">${tr('All states')}</option>
        ${BUNDESLAENDER.map(l => `<option value="${l.id}"${l.id === pr.land ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
      <fieldset><legend>${tr('Your topics')}</legend>
        ${themenSortiert().map(t => box('thema', t.id, pr.themen.includes(t.id), esc(t.titel))).join('')}</fieldset>
      ${box('hinweise', '1', pr.hinweise, tr('Show notes before my elections'))}
      <div class="row"><button class="btn primary">${tr('Save profile')}</button></div>
    </form></section>`;
}

// Beitraege aus Instagram und TikTok pruefen: Android ueber das Teilen-Menue, iPhone und iPad ueber einen Kurzbefehl,
// weil Apple Web-Apps nicht ins Teilen-Menue laesst.
function teilenPanel(angemeldet) {
  const an = hinweisAn();
  const wahl = (v, aktiv, text) => `<button data-action="teilen" data-v="${v}" aria-pressed="${aktiv}">${text}</button>`;
  const kopierbar = (name, wert) => `<li>${name}<br><code class="kopierbar">${esc(wert)}</code> <button class="btn" data-action="kopieren" data-text="${esc(wert)}">${tr('Copy')}</button></li>`;
  const anleitung = angemeldet && K.schluessel ? `<p class="notice">${tr('This key is shown only once. Treat it like a password: anyone who has it can start checks in your name.')}</p>
      <ol class="schritte">${kopierbar(tr('Copy your key:'), K.schluessel)}
      <li>${tr('Load the finished shortcut, then tap the file in the Safari downloads. The Shortcuts app opens. If the file does not load, open Fundstelle in Safari for this step.')}<br><a class="btn" href="./Fundstelle.shortcut" download="Fundstelle.shortcut">${tr('Load shortcut')}</a></li>
      <li>${tr('Tap “Set Up Shortcut” and paste the key when you are asked for it.')}</li>
      <li>${tr('In Instagram or TikTok, tap Share and choose Fundstelle. The first time, allow the connection and notifications.')}</li></ol>
      <details><summary>${tr('Build the shortcut yourself instead')}</summary><ol class="schritte"><li>${tr('Open the Shortcuts app, create a new shortcut and turn on “Show in Share Sheet” in its details. Allow only URLs.')}</li>
      <li>${tr('Add the action “Get Contents of URL”. Paste this address, choose the method POST and the request body JSON.')}</li>
      ${kopierbar(tr('Address'), FUNKTION)}
      <li>${tr('Add a text field named “url” and choose “Shortcut Input” as its value.')}</li>
      ${kopierbar(tr('Add a second text field named “schluessel” with this value:'), K.schluessel)}
      <li>${tr('Add the action “Show Notification” with “Contents of URL” as its text. Name the shortcut “Fundstelle”.')}</li></ol></details>` : '';
  return `<section class="panel" id="teilen"><h2>${tr('Check shared posts')}</h2>
    <p>${tr('In Instagram or TikTok, tap Share and choose Fundstelle. You get a first result after 30 seconds at the latest.')}</p>
    <h3>Android</h3>
    ${hinweisMoeglich() ? `<div class="seg">${wahl('app', !an, tr('Open the app'))}${wahl('hinweis', an, tr('Only notify me'))}</div>` : ''}
    <p class="note small">${tr('Fundstelle must be installed with Chrome. With “Only notify me” the app opens for a moment, closes again and reports the result as a notification.')}</p>
    <h3>iPhone, iPad</h3>
    <p class="note small">${tr('Apple does not let web apps into the share menu. A shortcut that you set up once does the same: it checks without opening the app and shows the result as a notification.')}</p>
    ${anleitung}
    ${angemeldet ? `<div class="row"><button class="btn" data-action="schluessel-neu">${tr('Create key for the shortcut')}</button><button class="btn" data-action="schluessel-loeschen">${tr('Delete key')}</button></div>`
    : `<p class="note small">${tr('Please sign in first, checks need an account.')}</p>`}
  </section>`;
}

// Einwilligung in die Speicherung (sync.js). Der Text sagt, was gespeichert wird, warum das heikel ist und wie man widerruft.
const einwilligungText = () => tr('I agree that Fundstelle stores my profile, saved questions and own research in my account, even though they may reveal my political interests. I can withdraw this at any time in the settings.');
function einwilligungBlock() {
  const mehr = `<a href="#datenschutz">${tr('Privacy policy')}</a>`;
  const loeschen = text => `<button class="btn" data-action="einwilligung-widerrufen">${text}</button>`;
  if (sync.darfSpeichern()) return `<p class="note small">${tr('You have agreed to storage in your account.')} ${mehr}</p><div class="row">${loeschen(tr('Withdraw consent and delete data'))}</div>`;
  return `<div class="notice"><b>${tr('Syncing is off')}</b><p>${einwilligungText()} ${mehr}</p><p>${tr('Without consent, everything stays on this device and your account still works.')}${sync.einwilligung() ? '' : ` ${tr('Anything already stored in your account stays there until you decide.')}`}</p>
    <div class="row"><button class="btn primary" data-action="einwilligen">${tr('Agree and sync')}</button>${loeschen(tr('Do not agree, delete stored data'))}</div></div>`;
}

function ago(iso) { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? tr('just now') : tr('{n} min ago', { n: m }); }
export function syncLine() {
  const st = sync.status;
  return { syncing: tr('Syncing…'), offline: tr('Offline. Changes sync when you are back online.'), error: tr('Sync failed: {msg}', { msg: esc(st.error || '') }), idle: st.last ? tr('Synced {ago}', { ago: ago(st.last) }) : '' }[st.state] || '';
}
export function viewSettings() {
  let theme = 'system'; try { theme = localStorage.getItem('theme') || 'system'; } catch {}
  const st = sync.status;
  const account = st.state === 'connecting' ? `<p class="note">${tr('Connecting …')}</p>`
    : st.state === 'unavailable' || st.state === 'off' ? `<p class="note">${tr('Local only: add your Supabase keys in config.js to sync between devices.')}</p>`
    : !st.user ? `<form class="stack" data-form="sign-in">
        <label>${tr('Email')}<input name="email" type="email" autocomplete="email" required></label>
        <label>${tr('Password')}<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
        <p class="note small">${tr('What is stored with an account:')} <a href="#datenschutz">${tr('Privacy policy')}</a></p>
        <label class="check"><input type="checkbox" name="einwilligung" value="1"> <span>${tr('For a new account, optional:')} ${einwilligungText()}</span></label>
        <div class="row"><button class="btn primary">${tr('Sign in')}</button><button type="button" class="btn" data-action="sign-up">${tr('Create account')}</button></div></form>`
    : `<p>${tr('Signed in as {email}', { email: esc(st.user.email) })}</p><p class="note">${syncLine()}</p>${einwilligungBlock()}<div class="row"><button class="btn" data-action="sign-out">${tr('Sign out')}</button></div>`;
  return `
  <header class="page-head"><h1>${tr('Settings')}</h1></header>
  ${profilPanel()}
  <section class="panel"><h2>${tr('Appearance')}</h2>
    <div class="seg">${['system', 'light', 'dark'].map(v => `<button data-action="theme" data-v="${v}" aria-pressed="${v === theme}">${tr(v[0].toUpperCase() + v.slice(1))}</button>`).join('')}</div>
    <h2>${tr('Language')}</h2>
    <div class="seg">${[['en', 'English'], ['de', 'Deutsch']].map(([v, l]) => `<button data-action="lang" data-v="${v}" aria-pressed="${v === getLang()}">${l}</button>`).join('')}</div>
  </section>
  ${teilenPanel(!!st.user)}
  <section class="panel"><h2>${tr('Sync')}</h2>${account}</section>
  <section class="panel"><h2>${tr('Your data')}</h2>
    <div class="row"><button class="btn" data-action="export">${tr('Export backup')}</button><label class="btn">${tr('Import backup')}<input type="file" id="import-file" accept="application/json" hidden></label></div>
  </section>`;
}
