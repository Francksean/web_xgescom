import type { Metadata } from "next";
import { ConsultationArticle } from "@/components/stock/ConsultationArticle";

export const metadata: Metadata = { title: "Consultation article" };

export default function Page() {
  return <ConsultationArticle />;
}
