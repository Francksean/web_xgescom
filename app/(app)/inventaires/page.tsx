import type { Metadata } from "next";
import { Suivi } from "@/components/inventaire/Suivi";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Suivi des inventaires" };

export default function InventairePage() {
  return <Page><Suivi /></Page>;
}
