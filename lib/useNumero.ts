"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Numéro d'inventaire porté par l'adresse (?n=12), pour que les écrans du circuit s'enchaînent. */
export function useNumero(): [number | undefined, (n: number | undefined) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("n");
  const numero = raw && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const set = (n: number | undefined) => router.replace(n == null ? pathname : `${pathname}?n=${n}`);
  return [numero, set];
}
