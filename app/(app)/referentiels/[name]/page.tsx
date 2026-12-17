import { notFound } from "next/navigation";
import type { RefName } from "@/lib/api";
import { REF_CONFIGS, refConfig } from "@/lib/referentiels-config";
import { RefCrud } from "@/components/RefCrud";
import { TypesBordereau } from "@/components/TypesBordereau";

export function generateStaticParams() {
  return REF_CONFIGS.map((c) => ({ name: c.name }));
}

export default async function ReferentielPage({ params }: PageProps<"/referentiels/[name]">) {
  const { name } = await params;
  if (!refConfig(name)) notFound();
  if (name === "typesBordereau") return <TypesBordereau />;
  return <RefCrud name={name as RefName} />;
}
