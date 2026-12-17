/**
 * Erreur remontée par l'API (mock ou http). Les écrans n'affichent que `message` :
 * le backend renvoie un message métier lisible (4xx), le réseau et les 5xx reçoivent un message générique.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    /** Statut HTTP ; 0 = réseau injoignable ou délai dépassé. */
    readonly status = 400,
    /** Code machine optionnel (ex. STOCK_INSUFFISANT) pour un traitement spécifique côté écran. */
    readonly code?: string,
    /** Détails par champ ou par ligne, si le backend en fournit. */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get nonAuthentifie() { return this.status === 401; }
  get interdit() { return this.status === 403; }
  get introuvable() { return this.status === 404; }
  get conflit() { return this.status === 409; }
}

/** Message affichable pour n'importe quelle erreur levée par un service. */
export const messageErreur = (e: unknown, defaut = "Opération impossible.") =>
  e instanceof Error && e.message ? e.message : defaut;
