"use client";

import { Button, makeStyles, mergeClasses, shorthands, tokens, type ButtonProps } from "@fluentui/react-components";

const useStyles = makeStyles({
  primaire: {
    transitionProperty: "box-shadow, transform",
    transitionDuration: "150ms",
    ":hover": { boxShadow: "0 2px 8px rgb(15 108 189 / 0.3)" },
    ":hover:active": { transform: "scale(0.98)" },
  },
  danger: { color: tokens.colorPaletteRedForeground1, ...shorthands.borderColor(tokens.colorPaletteRedBorder2) },
});

/** Bouton d'action principale : Fluent primary, bleu de marque. */
export function PrimaryButton({ className, ...p }: ButtonProps) {
  const s = useStyles();
  return <Button appearance="primary" shape="circular" className={mergeClasses(s.primaire, className)} {...p} />;
}

/** Bouton secondaire en pilule ; `danger` pour les actions destructrices. */
export function SecondaryButton({ danger, className, ...p }: ButtonProps & { danger?: boolean }) {
  const s = useStyles();
  return <Button appearance="outline" shape="circular" className={mergeClasses(danger && s.danger, className)} {...p} />;
}

/** En-tête de page : bandeau bleu pâle, titre, sous-titre et actions. */
export function PageHeader({ title, subtitle, actions, badge }: { title: React.ReactNode; subtitle?: string; actions?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <header className="xg-pageheader">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-3 text-xl font-semibold">{title}{badge}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Surface de contenu : carte arrondie, filet bleu en haut. */
export function Surface({ children, className, accent = false }: { children: React.ReactNode; className?: string; accent?: boolean }) {
  return <section className={mergeClasses("xg-surface", accent && "xg-surface-accent", className)}>{children}</section>;
}
