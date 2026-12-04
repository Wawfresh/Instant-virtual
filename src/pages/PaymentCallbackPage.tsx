import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const txRef = searchParams.get("tx_ref") || "N/A";

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-14 vault-bg">
        <div className="glass w-full rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="display mt-4 text-4xl">
            PAYMENT <span className="text-gradient-gold">CONFIRMED</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your Diamonds have been credited to your wallet and are ready for
            instant AI analysis.
          </p>
          <p className="mt-4 rounded-xl border border-border/60 bg-surface-2/60 px-4 py-2 font-mono text-xs text-lux">
            Reference: {txRef}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              to="/analysis"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-neon)] px-6 text-sm font-semibold text-neon-foreground shadow smooth hover:-translate-y-0.5 hover:glow-neon"
            >
              <Sparkles className="h-4 w-4" />
              <span>Run AI Analysis</span>
            </Link>
            <Link
              to="/dashboard"
              className="glass inline-flex h-11 items-center justify-center rounded-xl px-6 text-sm font-medium text-foreground smooth hover:border-gold/60"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
