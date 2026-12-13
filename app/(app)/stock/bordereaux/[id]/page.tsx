import { Suspense } from "react";
import { BordereauScreen } from "@/components/BordereauScreen";

async function Contenu({ params }: { params: PageProps<"/stock/bordereaux/[id]">["params"] }) {
  const { id } = await params;
  return <BordereauScreen id={id} />;
}

// Les identifiants n'existent qu'à l'exécution : les params sont lus sous Suspense (Cache Components).
export default function Page(props: PageProps<"/stock/bordereaux/[id]">) {
  return <Suspense fallback={<p className="text-muted">Chargement…</p>}><Contenu params={props.params} /></Suspense>;
}
