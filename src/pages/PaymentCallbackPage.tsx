import { Link, useSearchParams } from "react-router-dom";
import { Clock } from "lucide-react";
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
      </main>

      <Footer />
    </div>
  );
}
