import type { Metadata } from "next";
import { AnalyseEcarts } from "@/components/inventaire/AnalyseEcarts";

export const metadata: Metadata = { title: "Analyse des écarts" };

export default function Page() {
  return <AnalyseEcarts />;
}
