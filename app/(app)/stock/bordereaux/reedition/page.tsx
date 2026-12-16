import type { Metadata } from "next";
import { ReeditionBordereaux } from "@/components/ReeditionBordereaux";

export const metadata: Metadata = { title: "Réédition des bordereaux" };

export default function Page() {
  return <ReeditionBordereaux />;
}
