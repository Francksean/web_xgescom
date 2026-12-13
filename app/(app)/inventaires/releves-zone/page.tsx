import type { Metadata } from "next";
import { ReleveZone } from "@/components/inventaire/ReleveZone";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Relevés par zone" };

export default function InventairePage() {
  return <Page><ReleveZone /></Page>;
}
