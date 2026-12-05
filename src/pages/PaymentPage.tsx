import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Copy, Loader2, Upload } from "lucide-react";
import { useApp } from "../context/AppContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { prepareScreenshotFile } from "../utils/imageOptimizer";
import type { AllowedImageMimeType } from "../types/analysis";

const ALLOWED_PROOF_MIMES: readonly AllowedImageMimeType[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

export function PaymentPage() {
  const { user, token, siteData, refreshMe, notify } = useApp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const planId = searchParams.get("plan");
  const plan =
    siteData.plans.find((p) => p.id === planId) ?? siteData.plans[1] ?? null;

  const [country, setCountry] = useState<"GH" | "NG">("GH");
  const [senderName, setSenderName] = useState(user?.full_name ?? "");
  const [senderAccount, setSenderAccount] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth?mode=login", { replace: true });
    }
  }, [user, navigate]);

  if (!user) return null;

  const isGhana = country === "GH";
  const amountDisplay = plan
    ? isGhana
      ? `GH₵${plan.price.toLocaleString()}`
      : `₦${Math.round(plan.price * 105).toLocaleString()}`
    : "GH₵0";

  // Clearly labeled sandbox/demo payment details — no real third-party personal credentials
  const demoAccount = isGhana
    ? {
        provider: "Mobile Money (Demo Sandbox)",
        number: "0000000000",
        accountName: "INSTANT VIRTUALS DEMO",
      }
    : {
        provider: "Bank Transfer (Demo Sandbox)",
        number: "0000000000",
        accountName: "INSTANT VIRTUALS DEMO",
      };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(demoAccount.number);
      setCopied(true);
      notify("success", "Copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("error", "Could not copy — please copy it manually");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!plan) {
      notify("error", "Choose a Diamond package first");
      return;
    }
    if (!senderName.trim()) {
      notify("error", "Enter the sender name");
      return;
    }

    setSubmitting(true);
    try {
      let screenshotBase64: string | undefined;
      let screenshotMimeType: AllowedImageMimeType | undefined;
      if (
        proofFile &&
        ALLOWED_PROOF_MIMES.includes(proofFile.type as AllowedImageMimeType)
      ) {
        const prepared = await prepareScreenshotFile(
          proofFile,
          proofFile.type as AllowedImageMimeType
        );
        screenshotBase64 = prepared.base64;
        screenshotMimeType = prepared.mimeType;
      }

      const res = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId: plan.id,
          country,
          senderName: senderName.trim(),
          senderAccount: senderAccount.trim(),
          proofFileName: proofFile?.name ?? "",
          screenshotBase64,
          screenshotMimeType,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        txRef?: string;
        error?: string;
      };

      if (!res.ok || !data.txRef) {
        throw new Error(data.error ?? "Could not submit your payment");
      }

      await refreshMe();
      notify("success", "Payment submitted — awaiting admin approval.");
      navigate(`/payment-callback?tx_ref=${encodeURIComponent(data.txRef)}`);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not submit your payment"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 vault-bg">
        <h1 className="display text-4xl">
          DIAMOND <span className="text-gradient-gold">DEPOSIT</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {plan ? (
            `${plan.name} package — ${plan.credits} Diamonds`
          ) : (
            <>
              No package selected.{" "}
              <Link to="/pricing" className="text-gold hover:underline">
                Choose a Diamond package
              </Link>
              .
            </>
          )}
        </p>

        <div className="glass mt-6 rounded-3xl p-6 sm:p-8">
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-lux">
              Amount due
            </p>
            <p className="display mt-2 text-6xl leading-none text-lux sm:text-7xl [text-shadow:0_0_30px_color-mix(in_oklab,var(--lux)_45%,transparent)]">
              {amountDisplay}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {isGhana ? "Ghana · GHS" : "Nigeria · NGN"}
            </p>
          </div>

          <div className="mt-7">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Where are you paying from?
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCountry("GH")}
                className={`rounded-2xl border-2 p-4 text-left smooth cursor-pointer ${
                  isGhana
                    ? "border-destructive bg-destructive/15 shadow-[0_0_24px_-8px_var(--destructive)]"
                    : "border-border hover:border-destructive/60"
                }`}
              >
                <p
                  className={`text-sm font-bold ${
                    isGhana ? "text-destructive" : ""
                  }`}
                >
                  Ghana
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Mobile Money transfer
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCountry("NG")}
                className={`rounded-2xl border-2 p-4 text-left smooth cursor-pointer ${
                  !isGhana
                    ? "border-success bg-success/15 shadow-[0_0_24px_-8px_var(--success)]"
                    : "border-border hover:border-success/60"
                }`}
              >
                <p
                  className={`text-sm font-bold ${
                    !isGhana ? "text-success" : ""
                  }`}
                >
                  Nigeria
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Bank transfer
                </p>
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-gold/40 bg-gold/5 p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gold">
                  {demoAccount.provider}
                </p>
                <p className="display mt-1 text-3xl tracking-wider text-foreground">
                  {demoAccount.number}
                </p>
                <p className="text-xs text-muted-foreground">
                  Account Name: {demoAccount.accountName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-lux smooth hover:border-lux/60 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Submit your payment details below. Your Diamonds will be credited
              once an admin reviews and approves your payment.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="sender-name" className="text-sm font-medium">
                Sender name
              </label>
              <input
                id="sender-name"
                type="text"
                required
                maxLength={100}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Full name on transfer"
                className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {!isGhana && (
              <div className="space-y-1.5">
                <label htmlFor="sender-account" className="text-sm font-medium">
                  Sender account number (optional)
                </label>
                <input
                  id="sender-account"
                  type="text"
                  maxLength={32}
                  value={senderAccount}
                  onChange={(e) => setSenderAccount(e.target.value)}
                  placeholder="10-digit account number"
                  className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-sm font-medium">
                Payment receipt screenshot (optional in demo)
              </span>
              <label
                htmlFor="payment-proof"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-4 text-xs text-muted-foreground smooth hover:border-gold/60"
              >
                <Upload className="h-4 w-4 text-gold" />
                <span>
                  {proofFile ? proofFile.name : "Upload receipt screenshot"}
                </span>
              </label>
              <input
                id="payment-proof"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !plan}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-8 text-sm font-bold uppercase tracking-[0.18em] text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Submit Payment</span>
            </button>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}
