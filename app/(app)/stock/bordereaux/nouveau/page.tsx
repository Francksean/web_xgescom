"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BordereauScreen } from "@/components/BordereauScreen";

function Nouveau() {
  const p = useSearchParams();
  // ?from=<id> duplique ; ?from=<id>&type=<code> transforme vers un autre type.
  return <BordereauScreen from={p.get("from") ?? undefined} type={p.get("type") ?? undefined} />;
}

export default function Page() {
  return <Suspense fallback={<p className="text-muted">Chargement…</p>}><Nouveau /></Suspense>;
}
