import type { Metadata } from "next";
import { Chargement } from "@/components/inventaire/Chargement";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Chargement des relevés" };

export default function InventairePage() {
  return <Page><Chargement /></Page>;
}
