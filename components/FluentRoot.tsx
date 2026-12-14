"use client";

import { useState } from "react";
import { useServerInsertedHTML } from "next/navigation";
import {
  createDOMRenderer, FluentProvider, RendererProvider, renderToStyleElements, SSRProvider, webLightTheme,
  type Theme,
} from "@fluentui/react-components";

/**
 * Thème Fluent 2 clair. Le bleu historique #0f6cbd est la couleur de marque (ramp 80) du thème officiel.
 * Angles quasi droits ; la hauteur compacte des contrôles est définie dans globals.css.
 */
const theme: Theme = {
  ...webLightTheme,
  borderRadiusMedium: "2px",
  borderRadiusLarge: "3px",
  borderRadiusXLarge: "4px",
  fontSizeBase300: "13px",
  lineHeightBase300: "18px",
  fontFamilyBase: `"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", var(--font-geist-sans), system-ui, sans-serif`,
};

/** Fluent génère ses styles (Griffel) : on les injecte côté serveur pour éviter le flash non stylé. */
export function FluentRoot({ children }: { children: React.ReactNode }) {
  const [renderer] = useState(() => createDOMRenderer());
  useServerInsertedHTML(() => <>{renderToStyleElements(renderer)}</>);
  return (
    <RendererProvider renderer={renderer}>
      <SSRProvider>
        <FluentProvider theme={theme} style={{ background: "transparent", minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
          {children}
        </FluentProvider>
      </SSRProvider>
    </RendererProvider>
  );
}
