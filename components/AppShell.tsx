"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from "@fluentui/react-components";
import { REF_CONFIGS } from "@/lib/referentiels-config";
import { useAuth } from "@/modules";

interface Entree { href: string; label: string }
interface Groupe { titre: string; sections: { titre?: string; items: Entree[] }[] }

/** Barre de menus calquée sur le desktop X'Apps : Traitement, Tdb/Recherche, Éditions, Fichiers (menus déroulants imbriqués). */
const MENU: Groupe[] = [
  {
    titre: "Traitement",
    sections: [
      { titre: "Stock", items: [
        { href: "/stock/bordereaux/nouveau", label: "Bordereaux stocks" },
      ] },
      { titre: "Inventaire", items: [
        { href: "/inventaires/express", label: "Inventaire express" },
        { href: "/inventaires/preparation", label: "Préparation" },
        { href: "/inventaires/releves", label: "Saisie des relevés" },
        { href: "/inventaires/releves-zone", label: "Relevés par zone" },
        { href: "/inventaires/chargement", label: "Chargement des relevés" },
        { href: "/inventaires/mise-a-jour", label: "Mise à jour fichier" },
        { href: "/inventaires/validation", label: "Validation" },
        { href: "/inventaires/epuration", label: "Épuration" },
      ] },
    ],
  },
  {
    titre: "Tdb/Recherche",
    sections: [
      { titre: "Stock", items: [
        { href: "/stock/bordereaux", label: "Recherche/Gestion" },
        { href: "/stock/consultation-article", label: "Consultation article" },
        { href: "/stock/valorises", label: "Stocks valorisés" },
        { href: "/stock/valorises/magasin", label: "Stocks valorisés/magasin" },
        { href: "/stock/valorises/fournisseur", label: "Stocks valorisés/fournisseur" },
        { href: "/stock/validation-en-attente", label: "Validation en attente" },
        { href: "/inventaires", label: "Suivi des inventaires" },
        { href: "/inventaires/analyse-ecarts", label: "Analyse écarts inventaire" },
        { href: "/stock/conso-interne", label: "Conso interne" },
      ] },
    ],
  },
  {
    titre: "Éditions",
    sections: [{ items: [
      { href: "/stock/bordereaux/reedition", label: "Réédition de bordereaux" },
      { href: "/inventaires/fiche-comptage", label: "Fiche de comptage" },
      { href: "/inventaires/edition", label: "Édition des écarts" },
    ] }],
  },
  { titre: "Fichiers", sections: [{ items: REF_CONFIGS.map((c) => ({ href: `/referentiels/${c.name}`, label: c.titre })) }] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  // Cookie présent mais session absente (ex. mock réinitialisé) : retour à la connexion.
  useEffect(() => {
    if (ready && !user) {
      // On efface le cookie, sinon proxy.ts renverrait /login vers / en boucle.
      document.cookie = "xg_session=; path=/; max-age=0";
      router.replace("/login");
    }
  }, [ready, user, router]);

  if (!ready || !user) return <div className="p-6 text-muted">Chargement…</div>;

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="no-print relative flex flex-wrap items-center gap-x-2 border-b border-line bg-surface-alt px-3 py-0.5">
        <Link href="/" className="mr-2 flex items-center gap-2 py-0.5 font-semibold">
          <span className="brand-mark" aria-hidden>X</span>XGescom
        </Link>
        <nav aria-label="Principal" className="flex items-center">
          {MENU.map((g) => <MenuGroupe key={g.titre} groupe={g} onGo={(href) => router.push(href)} />)}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="bg-tint px-2 py-0.5 text-xs font-semibold text-accent">Établissement {user.etablissement}</span>
          <span className="avatar" aria-hidden>{user.nom.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
          <span>{user.nom} <span className="text-muted">({user.role})</span></span>
          <Button appearance="subtle" onClick={async () => { await logout(); router.replace("/login"); }}>Déconnexion</Button>
        </div>
      </header>
      <main className="flex-1 bg-background px-6 py-3 lg:px-12 xl:px-20 2xl:px-32">{children}</main>
    </div>
  );
}

function MenuGroupe({ groupe, onGo }: { groupe: Groupe; onGo(href: string): void }) {
  const items = (list: Entree[]) => list.map((i) => <MenuItem key={i.href} onClick={() => onGo(i.href)}>{i.label}</MenuItem>);
  return (
    <Menu openOnHover hoverDelay={0}>
      <MenuTrigger disableButtonEnhancement>
        <Button appearance="subtle" className="xg-menubtn">{groupe.titre}</Button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {groupe.sections.map((sec, k) =>
            sec.titre ? (
              <Menu key={k} openOnHover hoverDelay={0}>
                <MenuTrigger disableButtonEnhancement><MenuItem>{sec.titre}</MenuItem></MenuTrigger>
                <MenuPopover><MenuList>{items(sec.items)}</MenuList></MenuPopover>
              </Menu>
            ) : items(sec.items))}
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}
