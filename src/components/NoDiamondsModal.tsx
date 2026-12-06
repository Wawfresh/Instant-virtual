import { Gem, X } from "lucide-react";

interface NoDiamondsModalProps {
  open: boolean;
  onClose: () => void;
  onBuyDiamonds: () => void;
}

export function NoDiamondsModal({
  open,
  onClose,
  onBuyDiamonds,
}: NoDiamondsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="no-diamonds-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass relative w-full max-w-md rounded-3xl border border-gold/35 p-7 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close popup"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-border/60 text-muted-foreground smooth hover:border-foreground/40 hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
          <Gem className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2
          id="no-diamonds-heading"
          className="display mt-4 text-4xl tracking-wide text-foreground"
        >
          NO <span className="text-gradient-gold">DIAMONDS</span>
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          You need at least 1 Diamond credit before you can analyze a betting
          slip. Purchase a Diamond package to continue.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onBuyDiamonds}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-6 text-sm font-bold uppercase tracking-[0.16em] text-gold-foreground shadow smooth hover:-translate-y-0.5 cursor-pointer"
          >
            <Gem className="h-4 w-4" aria-hidden="true" />
            <span>Buy Diamonds</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-border/80 bg-transparent px-6 text-sm font-semibold text-foreground smooth hover:border-foreground/40 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
