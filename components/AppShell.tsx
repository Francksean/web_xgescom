"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Button } from "@fluentui/react-components";
import { useAuth } from "@/lib/auth/context";

interface Entree { href: string; label: string }
const MENU: { titre: string; items: Entree[] }[] = [
  {
    titre: "Stock",
    items: [
      { href: "/stock/bordereaux", label: "Bordereaux" },
      { href: "/stock/bordereaux/nouveau", label: "Nouveau bordereau" },
    ],
  },
  {
    titre: "Inventaires",
    items: [
      { href: "/inventaires", label: "Suivi des inventaires" },
      { href: "/inventaires/express", label: "Inventaire express" },
      { href: "/inventaires/preparation", label: "Préparation" },
      { href: "/inventaires/fiche-comptage", label: "Fiche de comptage" },
      { href: "/inventaires/releves", label: "Saisie des relevés" },
      { href: "/inventaires/releves-zone", label: "Relevés par zone" },
      { href: "/inventaires/chargement", label: "Chargement des relevés" },
      { href: "/inventaires/edition", label: "Édition des écarts" },
      { href: "/inventaires/mise-a-jour", label: "Mise à jour fichier" },
      { href: "/inventaires/validation", label: "Validation" },
      { href: "/inventaires/epuration", label: "Épuration" },
      { href: "/inventaires/analyse-ecarts", label: "Analyse des écarts" },
    ],
  },
  { titre: "Référentiels", items: [{ href: "/referentiels", label: "Articles, dépôts, zones…" }] },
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
    <div className="flex min-h-screen flex-1">
      <aside className="no-print w-64 shrink-0 border-r border-line bg-surface-alt p-3">
        <Link href="/" className="mb-5 flex items-center gap-2.5 px-2 py-1 text-base font-semibold">
          <span className="brand-mark" aria-hidden>X</span>XGescom
        </Link>
        <Suspense fallback={null}><SideNav /></Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print relative flex items-center justify-between border-b border-line bg-white px-6 py-2.5">
          <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: "var(--xg-vivid)" }} aria-hidden />
          <span className="rounded-full bg-tint px-3 py-1 text-xs font-semibold text-accent">Établissement {user.etablissement}</span>
          <div className="flex items-center gap-3">
            <span className="avatar" aria-hidden>{user.nom.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
            <span className="leading-tight">{user.nom}<span className="block text-xs text-muted">{user.role}</span></span>
            <Button appearance="subtle" shape="circular" onClick={async () => { await logout(); router.replace("/login"); }}>Déconnexion</Button>
          </div>
        </header>
        <main className="flex-1 bg-background p-6">{children}</main>
      </div>
    </div>
  );
}

// usePathname() est lu à l'exécution : isolé sous Suspense pour ne pas bloquer le prérendu des routes dynamiques.
function SideNav() {
  const pathname = usePathname();
  return (
      <nav aria-label="Principal" className="space-y-4">
        {MENU.map((g) => (
          <div key={g.titre}>
            <p className="px-3.5 pb-1 text-xs font-semibold text-muted">{g.titre}</p>
            <ul>
              {g.items.map((i) => {
                const actif = pathname === i.href;
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={actif ? "page" : undefined} className="nav-link">
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
  );
}
