"use client";

import { useState } from "react";
import { Button } from "@fluentui/react-components";
import { ChevronDown20Regular, ChevronRight20Regular, Search20Regular } from "@fluentui/react-icons";
import { PrimaryButton } from "./ui";
import { Surface } from "./ui";

interface Props {
  title?: string;
  children: React.ReactNode;
  onSearch(): void;
  onReset(): void;
  busy?: boolean;
}

/** Panneau de critères (équivalent du mode RECHERCHE F8) : repliable, Entrée lance la recherche. */
export function CriteriaPanel({ title = "Critères de recherche", children, onSearch, onReset, busy }: Props) {
  const [ouvert, setOuvert] = useState(true);
  return (
    <Surface className="no-print">
      <form onSubmit={(e) => { e.preventDefault(); onSearch(); }}>
        <Button appearance="transparent" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert}
          icon={ouvert ? <ChevronDown20Regular /> : <ChevronRight20Regular />} style={{ margin: "0.5rem 0.5rem 0", fontWeight: 600 }}>
          {title}
        </Button>
        {ouvert && (
          <div className="px-5 pb-5 pt-2">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
            <div className="mt-5 flex gap-2">
              <PrimaryButton type="submit" icon={<Search20Regular />} disabled={busy}>{busy ? "Recherche…" : "Chercher"}</PrimaryButton>
              <Button appearance="outline" shape="circular" onClick={onReset}>Réinitialiser</Button>
            </div>
          </div>
        )}
      </form>
    </Surface>
  );
}
