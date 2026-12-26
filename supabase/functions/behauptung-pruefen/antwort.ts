// antwort.ts — ein Pruefergebnis als kurze Mitteilung fuer den Kurzbefehl (reiner Text, Deutsch).
import type { Urteil } from './pruefung.ts';

const URTEIL: Record<Urteil, string> = { stimmt: 'Stimmt', stimmt_nicht: 'Stimmt nicht', teilweise: 'Teilweise richtig', nicht_belegbar: 'Nicht belegbar' };
const GELESEN: Record<string, string> = { untertitel: 'Geprüft: Beschreibung und gesprochener Text.', beschreibung: 'Geprüft: nur die Beschreibung, nicht das Video.' };
const FEHLER: Record<string, string> = {
  grenze: 'Die Grenze für Prüfungen ist erreicht. Bitte versuchen Sie es später noch einmal.',
  link_nicht_lesbar: 'Der Beitrag ließ sich nicht lesen. Fügen Sie den Text bitte in Fundstelle ein.',
  behauptung_unklar: 'In dem Beitrag wurde keine klare Behauptung gefunden.',
  schluessel: 'Der Schlüssel gilt nicht mehr. Bitte legen Sie in Fundstelle unter Einstellungen einen neuen an.',
  zu_langsam: 'Nach 30 Sekunden noch nicht geklärt. Bitte prüfen Sie den Link in Fundstelle.' };

export const fehlerText = (f: string) => FEHLER[f] ?? 'Die Prüfung hat nicht geklappt. Bitte versuchen Sie es noch einmal.';
export function kurzText(e: { urteil: Urteil; behauptung: string; begruendung: string; gelesen: string | null }, vorlaeufig: boolean): string {
  return [`${URTEIL[e.urteil]}${vorlaeufig ? ' (vorläufig)' : ''}: „${e.behauptung}“`, e.begruendung, GELESEN[e.gelesen ?? ''] ?? ''].filter(Boolean).join('\n');
}
