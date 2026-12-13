import type { Metadata } from "next";
import { Validation } from "@/components/inventaire/Validation";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Validation de l'inventaire" };

export default function InventairePage() {
  return <Page><Validation /></Page>;
}
