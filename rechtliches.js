// rechtliches.js — Angaben und Texte fuer Impressum und Datenschutzerklaerung (nur Deutsch, wie es rechtlich gilt).
// Aendert sich, was die App speichert oder an wen sie etwas schickt, muss DATENSCHUTZ hier mitgeaendert werden.

// Pflichtangaben. Sind Felder leer, zeigt die Seite sie als fehlend, und scripts/check-release.mjs verhindert die Freigabe.
export const ANBIETER = { name: 'Lennox Dzierzon', strasse: 'Vorderer Mühlenweg 8', ort: '24242 Felde', email: 'lennoxdzierzon@gmail.com' };
// Nur ausfuellen, wenn eine andere Person fuer die Inhalte verantwortlich ist (§ 18 Abs. 2 MStV), sonst gilt ANBIETER.
export const VERANTWORTLICH = { name: '', strasse: '', ort: '' };
export const STAND = '28.12.2026';

export const fehlendeAngaben = () => Object.entries(ANBIETER).filter(([, wert]) => !wert.trim()).map(([feld]) => feld);

// Je Abschnitt: Ueberschrift und Absaetze. Ein Absatz als Liste wird eine Aufzaehlung.
export const DATENSCHUTZ = [
  { titel: 'Das Wichtigste in Kürze', text: [
    'Fundstelle lässt sich ohne Konto lesen. Es gibt keine Werbung, keine Auswertung Ihres Verhaltens und keine Cookies zur Wiedererkennung.',
    'Ein Konto brauchen nur die eigene Recherche, die Tiefensuche, das Prüfen von Links und der Abgleich zwischen Geräten. Bei Recherche, Tiefensuche und Prüfung gehen Ihre Eingaben an eine KI in den USA. Geben Sie deshalb nichts Privates ein.',
  ] },
  { titel: 'Beim Öffnen der App', text: [
    'Damit die Seite bei Ihnen ankommt, erhalten diese Dienste Ihre IP-Adresse und technische Angaben wie Browser und Uhrzeit:',
    ['GitHub Pages (GitHub Inc., USA) liefert die App aus und kann IP-Adressen aus Sicherheitsgründen speichern.',
      'Supabase (Supabase Inc., Datenbank in Frankfurt am Main) liefert Inhalte und Nachrichten.',
      'Google Fonts (Google) liefert die Schriften.',
      'jsDelivr liefert die Programmbibliothek für die Verbindung zur Datenbank.'],
    'Rechtsgrundlage ist das berechtigte Interesse, die App sicher und zuverlässig anzubieten (Art. 6 Abs. 1 Buchst. f DSGVO).',
  ] },
  { titel: 'Was auf Ihrem Gerät bleibt', text: [
    'Die App speichert im Browser Ihre Einstellungen, Ihr Profil (interessante Wahlen, Bundesland, Themen), gemerkte Fragen, eigene Recherchen, zuletzt geladene Inhalte, das letzte Ergebnis eines geteilten Beitrags und, falls Sie angemeldet sind, die Anmeldung. Das ist nötig, damit die gewünschten Funktionen arbeiten, auch ohne Internet (§ 25 Abs. 2 Nr. 2 TDDDG).',
    'Sie löschen diese Daten, indem Sie in Ihrem Browser die Websitedaten von Fundstelle entfernen.',
  ] },
  { titel: 'Konto und Abgleich', text: [
    'Für ein Konto speichert Supabase in Frankfurt am Main Ihre E-Mail-Adresse, Ihr Passwort in verschlüsselter Form (als Prüfwert) und Anmeldezeiten. Nur wenn Sie ausdrücklich einwilligen, werden außerdem Profil, gemerkte Fragen und eigene Recherchen dort gespeichert, damit sie auf allen Ihren Geräten erscheinen. Ihre Entscheidung wird mit Datum am Konto vermerkt. Konten von vor dem 28.12.2026 werden um diese Entscheidung gebeten. Bis dahin kommt dort nichts Neues hinzu, früher Gespeichertes bleibt unverändert.',
    'Aus Themen und Fragen könnten Rückschlüsse auf Ihre politischen Interessen möglich sein. Deshalb ist die Einwilligung freiwillig: Ohne sie funktioniert das Konto, aber der Abgleich bleibt aus, und Profil, gemerkte Fragen und eigene Recherchen bleiben auf Ihrem Gerät. Sie können jederzeit in den Einstellungen widerrufen. Dann werden diese Daten im Konto gelöscht. Was bis dahin gespeichert war, bleibt rechtmäßig verarbeitet.',
    'Rechtsgrundlage für das Konto ist seine Bereitstellung (Art. 6 Abs. 1 Buchst. b DSGVO), für Profil, gemerkte Fragen und eigene Recherchen Ihre Einwilligung (Art. 6 Abs. 1 Buchst. a und Art. 9 Abs. 2 Buchst. a DSGVO). Die Daten bleiben gespeichert, bis das Konto gelöscht wird. Dafür genügt eine E-Mail an die Adresse im Impressum.',
  ] },
  { titel: 'Eigene Recherche, Tiefensuche und Prüfen', text: [
    'Ihre Frage, Ihr Text oder der Inhalt des Links geht über Supabase an die KI Claude von Anthropic (USA). Ihre E-Mail-Adresse und Ihre IP-Adresse gibt Fundstelle dabei nicht weiter. Anthropic löscht Eingaben und Antworten nach eigenen Angaben in der Regel nach 30 Tagen, bei Verstößen gegen die Nutzungsregeln oder gesetzlichen Pflichten später.',
    'Fragen zu Personen und Parteien werden außerdem bei abgeordnetenwatch.de und beim Informationssystem des Bundestags nachgeschlagen, ohne Angaben zu Ihnen.',
    'Um Missbrauch zu begrenzen, speichert Fundstelle zu jeder Anfrage Ihre Kontonummer, die Uhrzeit und höchstens 200 Zeichen der Frage oder des Links. Einträge, die älter als 30 Tage sind, werden bei der nächsten Anfrage gelöscht, die irgendjemand stellt.',
    'Rechtsgrundlage ist die Ausführung der Funktion, die Sie starten (Art. 6 Abs. 1 Buchst. b DSGVO), für die Begrenzung das berechtigte Interesse am Schutz vor Missbrauch (Art. 6 Abs. 1 Buchst. f DSGVO).',
  ] },
  { titel: 'Geteilte Beiträge aus Instagram und TikTok', text: [
    'Der Server von Fundstelle ruft den geteilten Beitrag ab. Instagram und TikTok erfahren dabei nicht, wer ihn geteilt hat. Verarbeitet werden die Beschreibung, bei TikTok auch die Untertitel, dazu Kontoname und Datum des Beitrags. Diese Angaben gehen zur Prüfung an Anthropic.',
    'Für den Kurzbefehl auf iPhone und iPad speichert Fundstelle in Ihrem Konto einen Prüfwert Ihres Schlüssels sowie Adresse, Zeit und Ergebnis der letzten Prüfung. Die nächste Prüfung überschreibt das Ergebnis. Wenn Sie den Schlüssel in den Einstellungen löschen, werden Prüfwert und Ergebnis entfernt.',
    'Wer einen geprüften Beitrag veröffentlicht hat, kann der Verarbeitung widersprechen. Rechtsgrundlage ist hier das berechtigte Interesse, öffentliche politische Aussagen zu überprüfen (Art. 6 Abs. 1 Buchst. f DSGVO).',
  ] },
  { titel: 'Fehler melden', text: [
    'Wenn Sie angemeldet einen Fehler melden, werden Ihr Text, die betroffene Stelle, die Uhrzeit und Ihre Kontonummer gespeichert, um den Fehler zu beheben (Art. 6 Abs. 1 Buchst. f DSGVO). Die Meldung wird spätestens mit dem Konto gelöscht.',
  ] },
  { titel: 'Politikerinnen und Politiker', text: [
    'Fundstelle zeigt öffentliche Aussagen, Abstimmungen und Nachrichten zu Personen des politischen Lebens, jeweils mit Quelle. Rechtsgrundlage ist das berechtigte Interesse an politischer Information (Art. 6 Abs. 1 Buchst. f DSGVO). Hinweise auf Fehler nehmen wir unter der Adresse im Impressum entgegen.',
  ] },
  { titel: 'Übermittlung in die USA', text: [
    'GitHub, Google, Supabase und Anthropic haben ihren Sitz in den USA. Google ist nach dem Datenschutzrahmen zwischen der EU und den USA zertifiziert. Supabase stützt die Übermittlung auf die Standardvertragsklauseln der EU-Kommission.',
  ] },
  { titel: 'Ihre Rechte', text: [
    'Sie können Auskunft über Ihre Daten verlangen, sie berichtigen, löschen oder einschränken lassen und sie in einem gängigen Format erhalten. Einer Verarbeitung aus berechtigtem Interesse können Sie widersprechen. Schreiben Sie dafür an die Adresse im Impressum. Profil, gemerkte Fragen und Recherchen können Sie in den Einstellungen auch selbst als Datei sichern.',
    'Außerdem können Sie sich bei einer Datenschutzbehörde beschweren, zum Beispiel beim Unabhängigen Landeszentrum für Datenschutz Schleswig-Holstein in Kiel.',
    'Sie sind nicht verpflichtet, Daten anzugeben. Ohne E-Mail-Adresse ist aber kein Konto möglich. Die Urteile der KI betreffen Aussagen, nicht Sie: Es gibt keine automatische Entscheidung über Ihre Person.',
  ] },
];
