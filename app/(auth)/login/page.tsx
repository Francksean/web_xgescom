"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Field, Input, MessageBar, MessageBarBody } from "@fluentui/react-components";
import { PrimaryButton } from "@/components/ui";
import { useAuth } from "@/lib/auth/context";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/";
  const [erreur, setErreur] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErreur(null);
    try {
      await login(String(f.get("login")), String(f.get("mdp")));
      // Navigation complète : le proxy relit le cookie fraîchement posé.
      router.replace(next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Échec de connexion.");
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={onSubmit} className="xg-surface w-full max-w-sm space-y-4 rounded-2xl p-7 shadow-[var(--shadow-raised)]">
      <div className="flex items-center gap-3">
        <span className="brand-mark h-10 w-10 text-lg" aria-hidden>X</span>
        <div>
          <h1 className="text-lg font-semibold">Connexion à XGescom</h1>
          <p className="text-sm text-muted">Stock et inventaires</p>
        </div>
      </div>
      <Field label="Identifiant" required>
        <Input name="login" autoComplete="username" autoFocus required />
      </Field>
      <Field label="Mot de passe" required>
        <Input name="mdp" type="password" autoComplete="current-password" required />
      </Field>
      {erreur && <MessageBar intent="error" role="alert"><MessageBarBody>{erreur}</MessageBarBody></MessageBar>}
      <PrimaryButton type="submit" disabled={busy} style={{ width: "100%" }} size="large">
        {busy ? "Connexion en cours" : "Se connecter"}
      </PrimaryButton>
      {!process.env.NEXT_PUBLIC_API_URL && (
        <p className="text-xs text-muted">
          Mode démo : <code>saisie</code>, <code>controle</code>, <code>valide</code> ou <code>admin</code>, mot de passe <code>demo</code>.
        </p>
      )}
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="halo flex flex-1 items-center justify-center overflow-hidden bg-white p-6">
      <Suspense><LoginForm /></Suspense>
    </main>
  );
}
