import type { Metadata } from "next";
import { StocksValorises } from "@/components/stock/StocksValorises";

export const metadata: Metadata = { title: "Stocks valorisés" };

export default function Page() {
  return <StocksValorises par="article" />;
}
