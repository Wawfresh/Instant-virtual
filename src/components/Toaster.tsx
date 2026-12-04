import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { useApp } from "../context/AppContext";

export function Toaster() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <section
      aria-label="Notifications"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === "success"
            ? CheckCircle2
            : toast.tone === "error"
            ? AlertCircle
            : Info;
        const accent =
          toast.tone === "success"
            ? "border-success/50 text-success"
            : toast.tone === "error"
            ? "border-destructive/60 text-destructive"
            : "border-neon/50 text-neon";

        return (
          <div
            key={toast.id}
            className={`glass flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium text-foreground shadow-xl ${accent}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 text-foreground">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
