"use client";

import Link from "next/link";
import { ArrowSwap24Regular, ClipboardTaskListLtr24Regular, DocumentAdd24Regular, TableSearch24Regular } from "@fluentui/react-icons";
import { useAuth } from "@/lib/auth/context";

const RACCOURCIS = [
  { href: "/stock/bordereaux/nouveau", titre: "Nouveau bordereau", texte: "Achat, transfert, avaries, dons, prêts.", icone: <DocumentAdd24Regular /> },
  { href: "/stock/bordereaux", titre: "Gérer les bordereaux", texte: "Rechercher, consulter, annuler, clôturer.", icone: <TableSearch24Regular /> },
  { href: "/inventaires/express", titre: "Inventaire express", texte: "Compter rapidement en fin de journée.", icone: <ArrowSwap24Regular /> },
  { href: "/inventaires/preparation", titre: "Préparer un inventaire", texte: "Figer le stock théorique d'un dépôt.", icone: <ClipboardTaskListLtr24Regular /> },
];

export default function Accueil() {
  const { user } = useAuth();
  return (
    <div className="halo space-y-6">
      <header>
        <p className="text-sm text-muted">Tableau de bord</p>
        <h1 className="text-2xl font-semibold">Bonjour {user?.nom.split(" ")[0]}, que souhaitez-vous faire ?</h1>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {RACCOURCIS.map((r) => (
          <Link key={r.href} href={r.href} className="xg-tile">
            <span className="xg-tile-icon" aria-hidden>{r.icone}</span>
            <p className="font-semibold">{r.titre}</p>
            <p className="mt-1 text-sm text-muted">{r.texte}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
