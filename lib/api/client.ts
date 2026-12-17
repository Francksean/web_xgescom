import { ApiError } from "./errors";

/** Corps d'erreur attendu du backend : { message, code?, details? } avec un statut 4xx/5xx. */
interface CorpsErreur { message?: string; code?: string; details?: unknown }

const DELAI_MS = 20_000;
const base = () => (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

let surNonAuthentifie: (() => void) | null = null;
/** Le store d'authentification s'y abonne : un 401 (session expirée) ramène à la connexion. */
export const onNonAuthentifie = (fn: (() => void) | null) => { surNonAuthentifie = fn; };

/** Query-string : ignore null, undefined et chaînes vides. */
export const qs = (o?: object) => {
  const p = new URLSearchParams();
  Object.entries(o ?? {}).forEach(([k, v]) => v != null && v !== "" && p.set(k, String(v)));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export async function call<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), DELAI_MS);
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method,
      credentials: "include", // session par cookie HttpOnly posé par le backend
      signal: ctrl.signal,
      headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new ApiError(
      e instanceof DOMException && e.name === "AbortError" ? "Le serveur met trop de temps à répondre." : "Serveur injoignable. Vérifiez la connexion.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as CorpsErreur | null;
    if (res.status === 401 && path !== "/auth/login" && path !== "/auth/me") surNonAuthentifie?.();
    const generique = res.status >= 500 ? "Erreur du serveur. Réessayez plus tard." : `Erreur ${res.status}`;
    throw new ApiError(err?.message ?? generique, res.status, err?.code, err?.details);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
