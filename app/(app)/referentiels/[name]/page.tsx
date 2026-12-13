import { notFound } from "next/navigation";
import type { RefName } from "@/lib/api";
import { REF_CONFIGS, refConfig } from "@/lib/referentiels-config";
import { RefCrud } from "@/components/RefCrud";

export function generateStaticParams() {
  return REF_CONFIGS.map((c) => ({ name: c.name }));
}

export default async function ReferentielPage({ params }: PageProps<"/referentiels/[name]">) {
  const { name } = await params;
  if (!refConfig(name)) notFound();
  return <RefCrud name={name as RefName} />;
}
