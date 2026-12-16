import type { Metadata } from "next";
import { Express } from "@/components/inventaire/Express";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Inventaire express" };

export default function InventairePage() {
  return <Page><Express /></Page>;
}
