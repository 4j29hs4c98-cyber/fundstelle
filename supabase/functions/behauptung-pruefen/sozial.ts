// sozial.ts — liest, was TikTok und Instagram oeffentlich zu einem Beitrag ausliefern, ohne Netz: Beschreibung und
// automatische Untertitel. Das Bild selbst wird nie ausgewertet; die App sagt deshalb dazu, was gelesen wurde.
import { aufListe } from './pruefung.ts';

export type Gelesen = 'untertitel' | 'beschreibung' | 'seite';
// konto und datum: von wem und wann. Ohne den Zeitpunkt wuerde eine alte Zahl gegen die heutige geprueft.
export type Herkunft = { konto: string | null; datum: string | null };
export type Beitrag = Herkunft & { text: string; gelesen: Gelesen };
const kontoVon = (v: unknown) => (typeof v === 'string' && /^[\w.]{1,40}$/.test(v) ? v : null);
const tagVon = (ms: number) => (Number.isFinite(ms) && ms > 0 && ms < 8e15 ? new Date(ms).toISOString().slice(0, 10) : null);
export const UNTERTITEL_SEITEN = ['tiktok.com', 'tiktokcdn.com', 'tiktokcdn-eu.com', 'tiktokcdn-us.com'];
const BESCHREIBUNG_MAX = 3000, GESPROCHEN_MAX = 8000;
const sauber = (t: string) => t.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim();

export function netzwerkVon(u: URL): 'tiktok' | 'instagram' | null {
  if (aufListe(u, ['tiktok.com'])) return 'tiktok';
  return aufListe(u, ['instagram.com']) ? 'instagram' : null;
}

// Die Videodaten stehen als JSON in der Seite. Fehlen sie (Anmeldeseite, geloeschtes Video), gibt es nichts zu pruefen.
export function tiktokLesen(roh: string): Herkunft & { beschreibung: string; untertitel: string | null } | null {
  const json = roh.match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([^<]*)<\/script>/)?.[1];
  if (!json) return null;
  try {
    const video = JSON.parse(json)?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    if (!video) return null;
    const spuren: { LanguageCodeName?: unknown; Url?: unknown; Source?: unknown }[] = Array.isArray(video.video?.subtitleInfos) ? video.video.subtitleInfos : [];
    // Zuerst die Originalspur (ASR), nicht eine maschinelle Uebersetzung; darunter bevorzugt Deutsch.
    const rang = (s: typeof spuren[number]) => (s.Source === 'ASR' ? 0 : 2) + (String(s.LanguageCodeName).startsWith('deu') ? 0 : 1);
    const spur = spuren.filter(s => typeof s?.Url === 'string').sort((a, b) => rang(a) - rang(b))[0];
    return { beschreibung: sauber(typeof video.desc === 'string' ? video.desc : '').slice(0, BESCHREIBUNG_MAX), untertitel: spur ? String(spur.Url) : null,
      konto: kontoVon(video.author?.uniqueId), datum: tagVon(Number(video.createTime) * 1000) };
  } catch { return null; }
}

// "48K likes, 12 comments - name on December 26, 2026: "Text"." Nur der Text zwischen den Anfuehrungszeichen zaehlt.
export function instagramLesen(u: URL, beschreibung: string): Beitrag | null {
  if (!/\/(p|reels?|tv)\//.test(u.pathname)) return null;
  const text = sauber(beschreibung.match(/: "([\s\S]*?)"?\.?\s*$/)?.[1] ?? '').slice(0, BESCHREIBUNG_MAX);
  const kopf = beschreibung.match(/(?:^|- )([\w.]{1,40}) on ([A-Z][a-z]+ \d{1,2}, \d{4}): "/);
  return text ? { text, gelesen: 'beschreibung', konto: kontoVon(kopf?.[1]), datum: kopf ? tagVon(Date.parse(`${kopf[2]} UTC`)) : null } : null;
}

// WebVTT zu Fliesstext: Kopf, Zeitmarken und Leerzeilen fallen weg.
export const vttText = (vtt: string) => (/^\uFEFF?WEBVTT/.test(vtt)
  ? sauber(vtt.split(/\r?\n/).slice(1).filter(z => !/-->/.test(z) && !/^\d+$/.test(z.trim())).join(' ')).slice(0, GESPROCHEN_MAX) : '');
