import type { Metadata } from "next";
import { Releves } from "@/components/inventaire/Releves";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Saisie des relevés" };

export default function InventairePage() {
  return <Page><Releves /></Page>;
}
