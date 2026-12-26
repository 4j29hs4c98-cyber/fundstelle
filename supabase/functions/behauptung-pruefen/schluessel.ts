// schluessel.ts — persoenlicher Schluessel fuer den Kurzbefehl auf iPhone und iPad. Er kann nur eines: Pruefungen im
// Namen des Kontos starten, mit denselben Grenzen. Gespeichert ist nur sein Fingerabdruck (SHA-256) am Konto.
const FORM = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([0-9a-f]{64})$/;

export async function fingerabdruck(schluessel: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(schluessel));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function neuerSchluessel(nutzer: string): string {
  return `${nutzer}.${[...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('')}`;
}

export const nutzerAus = (schluessel: unknown): string | null => (typeof schluessel === 'string' ? schluessel.match(FORM)?.[1] ?? null : null);

export async function passt(schluessel: string, gespeichert: unknown): Promise<boolean> {
  if (typeof gespeichert !== 'string' || gespeichert.length !== 64) return false;
  const ist = await fingerabdruck(schluessel);
  let anders = 0;
  for (let i = 0; i < 64; i++) anders |= ist.charCodeAt(i) ^ gespeichert.charCodeAt(i);
  return anders === 0;
}
