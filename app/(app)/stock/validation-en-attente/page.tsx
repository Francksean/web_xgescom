import type { Metadata } from "next";
import { ValidationEnAttente } from "@/components/stock/ValidationEnAttente";

export const metadata: Metadata = { title: "Validation en attente" };

export default function Page() {
  return <ValidationEnAttente />;
}
