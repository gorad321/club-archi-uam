/** Règles du stockage Backblaze B2 (client ET serveur). Tarifs vérifiés en novembre 2026. */

export const GO = 1_000_000_000; // Backblaze compte en Go décimaux
export const GRATUIT_GO = 10;
export const PRIX_USD_PAR_GO_MOIS = 0.00695; // 6,95 $ par To et par mois
export const FCFA_PAR_USD = 600; // ordre de grandeur, pour l'affichage seulement

/** Paliers signalés par email aux admins. */
export const PALIERS_GO = [8, 10, 25, 50, 100, 250, 500, 1000] as const;

export function coutMensuel(octets: number) {
  const payants = Math.max(0, octets / GO - GRATUIT_GO);
  const usd = payants * PRIX_USD_PAR_GO_MOIS;
  return { usd, fcfa: usd * FCFA_PAR_USD };
}

export function formaterGo(octets: number) {
  const go = octets / GO;
  if (go < 1)
    return `${(octets / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} Mo`;
  return `${go.toLocaleString("fr-FR", { maximumFractionDigits: go < 10 ? 2 : 1 })} Go`;
}

export function formaterFcfa(f: number) {
  if (f === 0) return "0 FCFA";
  if (f < 50) return "moins de 50 FCFA";
  return `environ ${(Math.round(f / 50) * 50).toLocaleString("fr-FR")} FCFA`;
}
