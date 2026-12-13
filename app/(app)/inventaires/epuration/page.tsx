import type { Metadata } from "next";
import { Epuration } from "@/components/inventaire/Epuration";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Épuration des fiches" };

export default function InventairePage() {
  return <Page><Epuration /></Page>;
}
