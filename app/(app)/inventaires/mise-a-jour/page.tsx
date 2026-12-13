import type { Metadata } from "next";
import { MiseAJour } from "@/components/inventaire/MiseAJour";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Mise à jour du fichier" };

export default function InventairePage() {
  return <Page><MiseAJour /></Page>;
}
