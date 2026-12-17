"use client";

import {
  Button,
  Dialog as FDialog,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
} from "@fluentui/react-components";
import { Dismiss24Regular } from "@fluentui/react-icons";

const useStyles = makeStyles({
  surface: { borderRadius: "16px", overflow: "hidden", padding: 0 },
});

interface Props {
  open: boolean;
  onClose(): void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}

/** Dialogue modal Fluent : focus piégé, Échap et clic extérieur gérés ; filet bleu en tête. */
export function Dialog({ open, onClose, title, children, wide }: Props) {
  const s = useStyles();
  return (
    // Les évènements React traversent les portails : on empêche Entrée/flèches d'atteindre la grille sous-jacente.
    <span onKeyDown={(e) => e.stopPropagation()}>
      <FDialog
        open={open}
        onOpenChange={(_, d) => {
          if (!d.open) onClose();
        }}
        modalType="modal"
      >
        <DialogSurface
          className={s.surface}
          style={{ maxWidth: wide ? "48rem" : "32rem", width: "95vw" }}
        >
          <DialogBody style={{ padding: "1.25rem" }}>
            <DialogTitle
              action={
                <Button
                  appearance="subtle"
                  shape="circular"
                  aria-label="Fermer"
                  icon={<Dismiss24Regular />}
                  onClick={onClose}
                />
              }
            >
              {title}
            </DialogTitle>
            <DialogContent>{open && children}</DialogContent>
          </DialogBody>
        </DialogSurface>
      </FDialog>
    </span>
  );
}
