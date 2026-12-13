import type { Metadata } from "next";
import { Edition } from "@/components/inventaire/Edition";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Édition des écarts" };

export default function InventairePage() {
  return <Page><Edition /></Page>;
}
