// antwort.ts — ein Pruefergebnis als kurze Mitteilung fuer den Kurzbefehl (reiner Text, Deutsch).
import type { Urteil } from './pruefung.ts';
import { kuerzen } from './text.ts';

const URTEIL: Record<Urteil, string> = { stimmt: 'Stimmt', stimmt_nicht: 'Stimmt nicht', teilweise: 'Teilweise richtig', nicht_belegbar: 'Nicht belegbar' };
const GELESEN: Record<string, string> = { untertitel: 'Geprüft: Beschreibung und gesprochener Text.', beschreibung: 'Geprüft: nur die Beschreibung, nicht das Video.' };
const GRUND: Record<string, string> = { keine_belege: 'Kein Beleg ließ sich bestätigen.',
  zu_wenig_belege: 'Vorsichtiger eingestuft: Es fehlen geprüfte Belege von zwei Anbietern.', gegenprobe: 'Vorsichtiger eingestuft: Die Gegenprobe hat das Urteil nicht bestätigt.' };
const FEHLER: Record<string, string> = {
  grenze: 'Die Grenze für Prüfungen ist erreicht. Bitte versuchen Sie es später noch einmal.',
  link_nicht_lesbar: 'Der Beitrag ließ sich nicht lesen. Fügen Sie den Text bitte in Fundstelle ein.',
  behauptung_unklar: 'In dem Beitrag wurde keine klare Behauptung gefunden.',
  schluessel: 'Der Schlüssel gilt nicht mehr. Bitte legen Sie in Fundstelle unter Einstellungen einen neuen an.',
  zu_langsam: 'Nach 30 Sekunden noch nicht geklärt, die Prüfung läuft weiter. Teilen Sie den Beitrag in einer Minute noch einmal, dann kommt das Ergebnis, ohne dass eine neue Prüfung zählt.',
  laeuft: 'Dieser Beitrag wird gerade geprüft. Teilen Sie ihn in einer Minute noch einmal, dann kommt das Ergebnis.' };

export const fehlerText = (f: string) => FEHLER[f] ?? 'Die Prüfung hat nicht geklappt. Bitte versuchen Sie es noch einmal.';
export function kurzText(e: { urteil: Urteil; behauptung: string; begruendung: string; gelesen: string | null; grund: string | null; konto: string | null; datum: string | null }, vorlaeufig: boolean): string {
  const von = [e.konto && `von @${e.konto}`, e.datum && `vom ${e.datum.split('-').reverse().join('.')}`].filter(Boolean).join(' ');
  return [`${URTEIL[e.urteil]}${vorlaeufig ? ' (vorläufig)' : ''}: „${e.behauptung}“`, GRUND[e.grund ?? ''] ?? '', kuerzen(e.begruendung, 600), von && `Beitrag ${von}.`, GELESEN[e.gelesen ?? ''] ?? ''].filter(Boolean).join('\n');
}
