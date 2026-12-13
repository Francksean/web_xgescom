"use client";

import { Suspense } from "react";

/** Les écrans lisent ?n= : Suspense requis par Cache Components. */
export function Page({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-muted">Chargement…</p>}>{children}</Suspense>;
}

export const fmt = (n: number) => n.toLocaleString("fr-FR");
export const aujourdhui = () => new Date().toISOString().slice(0, 10);
