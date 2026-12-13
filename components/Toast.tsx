"use client";

import { createContext, useContext, useMemo } from "react";
import { Toast, ToastBody, Toaster, ToastTitle, useId, useToastController } from "@fluentui/react-components";

interface ToastApi { ok(m: string): void; erreur(m: string): void }
const Ctx = createContext<ToastApi | null>(null);

/** Notifications Fluent : succès brefs, erreurs conservées plus longtemps. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const toasterId = useId("toaster");
  const { dispatchToast } = useToastController(toasterId);

  const api = useMemo<ToastApi>(() => ({
    ok: (m) => dispatchToast(<Toast><ToastTitle>{m}</ToastTitle></Toast>, { intent: "success", timeout: 3500 }),
    erreur: (m) => dispatchToast(<Toast><ToastTitle>Action impossible</ToastTitle><ToastBody>{m}</ToastBody></Toast>, { intent: "error", timeout: 8000 }),
  }), [dispatchToast]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <Toaster toasterId={toasterId} position="bottom-end" />
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useToast doit être utilisé dans <ToastProvider>");
  return c;
}
