"use client";

import { useEffect, useRef } from "react";

interface Hotkeys {
  /** F10 ou Ctrl+S. */
  onSave?: () => void;
  /** F8 : bascule recherche / normal. */
  onToggleSearch?: () => void;
}

/** Raccourcis hérités de l'application desktop. */
export function useHotkeys(h: Hotkeys) {
  const ref = useRef(h);
  useEffect(() => { ref.current = h; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const save = e.key === "F10" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s");
      if (save && ref.current.onSave) { e.preventDefault(); ref.current.onSave(); }
      if (e.key === "F8" && ref.current.onToggleSearch) { e.preventDefault(); ref.current.onToggleSearch(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
