import type { Metadata } from "next";
import { Preparation } from "@/components/inventaire/Preparation";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Préparation d'un inventaire" };

export default function InventairePage() {
  return <Page><Preparation /></Page>;
}
