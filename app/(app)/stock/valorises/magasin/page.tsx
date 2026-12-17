import type { Metadata } from "next";
import { StocksValorises } from "@/components/stock/StocksValorises";

export const metadata: Metadata = { title: "Stocks valorisés par magasin" };

export default function Page() {
  return <StocksValorises par="depot" />;
}
