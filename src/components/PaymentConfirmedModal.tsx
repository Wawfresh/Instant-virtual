import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useApp } from "../context/AppContext";

export function PaymentConfirmedModal() {
  const { user, payments, acknowledgePaymentConfirmation } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;
  if (
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/super-admin")
  ) {
    return null;
  }

  const unacknowledged = payments.find(
    (p) => p.status === "approved" && p.confirmation_seen === false
  );

  if (!unacknowledged) return null;

  // PaymentCallbackPage displays the confirmation card inline for the matching tx_ref
  if (location.pathname === "/payment-callback") {
    const params = new URLSearchParams(location.search);
    if (params.get("tx_ref") === unacknowledged.tx_ref) {
      return null;
    }
  }

  const handleRunAnalysis = async () => {
    await acknowledgePaymentConfirmation(unacknowledged.id);
    navigate("/analysis");
  };

  const handleBackToDashboard = async () => {
    await acknowledgePaymentConfirmation(unacknowledged.id);
    if (location.pathname !== "/dashboard") {
      navigate("/dashboard");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-confirmed-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
    >
      <div className="glass w-full max-w-lg rounded-3xl border border-primary/25 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-500/15 text-green-500">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>

        <h2
          id="payment-confirmed-heading"
          className="display mt-4 text-4xl tracking-wide"
        >
          PAYMENT <span className="text-primary">CONFIRMED</span>
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Your Diamonds have been credited to your wallet and are ready for
          instant AI analysis.
        </p>

        <p className="mt-4 rounded-xl border border-border/60 bg-surface-2/60 px-4 py-2.5 font-mono text-xs text-lux">
          Reference: {unacknowledged.tx_ref}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void handleRunAnalysis()}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white shadow smooth hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Run AI Analysis</span>
          </button>

          <button
            type="button"
            onClick={() => void handleBackToDashboard()}
            className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-border/80 bg-transparent px-6 text-sm font-semibold text-foreground smooth hover:border-foreground/40 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
