import { Suspense } from "react";
import { BordereauImpression } from "@/components/BordereauImpression";

async function Contenu({ params }: { params: PageProps<"/stock/bordereaux/[id]/imprimer">["params"] }) {
  const { id } = await params;
  return <BordereauImpression id={id} />;
}

export default function Page(props: PageProps<"/stock/bordereaux/[id]/imprimer">) {
  return <Suspense fallback={<p className="text-muted">Chargement…</p>}><Contenu params={props.params} /></Suspense>;
}
