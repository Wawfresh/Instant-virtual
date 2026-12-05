import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, Sparkles, XCircle } from "lucide-react";
import { useApp } from "../context/AppContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token, payments, refreshMe, acknowledgePaymentConfirmation } =
    useApp();

  const txRef = searchParams.get("tx_ref") || "N/A";
  const matchedPayment = payments.find((p) => p.tx_ref === txRef) ?? null;
  const status = matchedPayment?.status ?? "pending";

  useEffect(() => {
    if (!token || status === "approved" || status === "rejected") return;
    void refreshMe(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshMe(true);
      }
    }, 5000);
    return () => {
      window.clearInterval(id);
    };
  }, [token, status, refreshMe]);

  const handleApprovedNavigate = async (destination: string) => {
    if (matchedPayment) {
      await acknowledgePaymentConfirmation(matchedPayment.id);
    }
    navigate(destination);
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-14 vault-bg">
        {status === "approved" ? (
          <div className="glass w-full rounded-3xl border border-primary/25 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-500/15 text-green-500">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="display mt-4 text-4xl">
              PAYMENT <span className="text-primary">CONFIRMED</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your Diamonds have been credited to your wallet and are ready for
              instant AI analysis.
            </p>
            <p className="mt-4 rounded-xl border border-border/60 bg-surface-2/60 px-4 py-2.5 font-mono text-xs text-lux">
              Reference: {txRef}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => void handleApprovedNavigate("/analysis")}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white shadow smooth hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Run AI Analysis</span>
              </button>

              <button
                type="button"
                onClick={() => void handleApprovedNavigate("/dashboard")}
                className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-border/80 bg-transparent px-6 text-sm font-semibold text-foreground smooth hover:border-foreground/40 cursor-pointer"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        ) : status === "rejected" ? (
          <div className="glass w-full rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="display mt-4 text-4xl">
              PAYMENT <span className="text-destructive">REJECTED</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your payment proof could not be verified. Please contact the admin
              on Telegram for assistance.
            </p>
            <p className="mt-4 rounded-xl border border-border/60 bg-surface-2/60 px-4 py-2 font-mono text-xs text-lux">
              Reference: {txRef}
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                to="/dashboard"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-[image:var(--gradient-gold)] px-6 text-sm font-semibold text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="glass w-full rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/15 text-gold">
              <Clock className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="display mt-4 text-4xl">
              PAYMENT <span className="text-gradient-gold">SUBMITTED</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your payment is awaiting admin approval. Your Diamonds will reflect
              on your dashboard as soon as the admin approves it.
            </p>
            <p className="mt-4 rounded-xl border border-border/60 bg-surface-2/60 px-4 py-2 font-mono text-xs text-lux">
              Reference: {txRef}
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                to="/dashboard"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-[image:var(--gradient-gold)] px-6 text-sm font-semibold text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
