import type { Metadata } from "next";
import { BordereauxListe } from "@/components/BordereauxListe";

export const metadata: Metadata = { title: "Bordereaux" };

export default function Page() {
  return <BordereauxListe />;
}
