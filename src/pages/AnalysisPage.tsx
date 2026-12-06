import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Brain, Gem, Loader2, Upload } from "lucide-react";
import { useApp } from "../context/AppContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { FixtureDisplay, splitFixtureTeams } from "../components/FixtureDisplay";
import { NoDiamondsModal } from "../components/NoDiamondsModal";
import { prepareScreenshotFile } from "../utils/imageOptimizer";
import {
  resolveSupportedSlipMime,
  submitSlipForAnalysis,
} from "../utils/analyzeSlipClient";
import type { SlipAnalysisResult } from "../types/site";

export function AnalysisPage() {
  const { user, token, refreshMe, updateCreditsLocally, notify } = useApp();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<SlipAnalysisResult | null>(null);
  const [pending, setPending] = useState(false);
  const [noDiamondsOpen, setNoDiamondsOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth?mode=login", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!user) return null;

  const credits = user.credits;
  const hasCredits = credits > 0;

  const handleFileChange = (selected: File | null) => {
    if (!selected) return;
    const supportedMime = resolveSupportedSlipMime(selected);
    if (!supportedMime) {
      notify("error", "Upload a PNG, JPEG, or WebP image file");
      return;
    }
    if (selected.size > 15 * 1024 * 1024) {
      notify("error", "Image must be under 15MB");
      return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setResult(null);
  };

  const handleRunAnalysis = async () => {
    if (!hasCredits) {
      setNoDiamondsOpen(true);
      notify("error", "No Diamonds");
      return;
    }
    if (!file) {
      notify("error", "Select a slip image first");
      return;
    }
    const supportedMime = resolveSupportedSlipMime(file);
    if (!supportedMime) {
      notify("error", "Upload a PNG, JPEG, or WebP image file");
      return;
    }
    if (!token) {
      notify("error", "Sign in again to continue");
      return;
    }

    setPending(true);
    try {
      const prepared = await prepareScreenshotFile(file, supportedMime);
      const data = await submitSlipForAnalysis(
        token,
        prepared.base64,
        prepared.mimeType
      );

      setResult(data.result);
      if (typeof data.creditsLeft === "number") {
        updateCreditsLocally(data.creditsLeft);
      }
      await refreshMe();

      if (!data.result.enough_games) {
        notify("error", "Not enough readable fixtures — no Diamond was used");
      } else {
        notify("success", "Analysis complete");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      if (/no diamonds|insufficient diamonds/i.test(msg)) {
        setNoDiamondsOpen(true);
      }
      notify("error", msg);
    } finally {
      setPending(false);
    }
  };

  const picks = result?.picks.slice(0, 2) ?? [];
  const hasTwoPicks = Boolean(result?.enough_games) && picks.length === 2;

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 vault-bg">
        <h1 className="display text-4xl sm:text-5xl">
          AI SLIP <span className="text-gradient-gold">ANALYSIS</span>
        </h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Gem className="h-4 w-4 text-gold" aria-hidden="true" />
          <span>{credits} Diamonds · 1 Diamond per analysis</span>
        </p>

        {!hasCredits && (
          <div className="glass mt-6 flex items-center gap-3 rounded-2xl border-neon/60 p-4">
            <Gem className="h-5 w-5 shrink-0 text-neon" aria-hidden="true" />
            <p className="text-sm">
              <span className="font-extrabold text-neon">
                You need diamonds to run an analysis.
              </span>{" "}
              <Link
                to="/pricing"
                className="font-extrabold text-neon underline decoration-2 underline-offset-2"
              >
                Buy diamonds
              </Link>{" "}
              <span className="text-muted-foreground">to continue.</span>
            </p>
          </div>
        )}

        <div className="glass mt-6 rounded-3xl p-6">
          <label
            htmlFor="slip"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-8 text-center smooth hover:border-neon/60"
          >
            <Upload className="h-7 w-7 text-neon" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {file ? file.name : "Upload your betting slip"}
            </span>
            <span className="text-xs text-muted-foreground">
              PNG, JPG, or WebP · max 15MB
            </span>
          </label>
          <input
            id="slip"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          />

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded betting slip preview"
              className="mt-4 max-h-96 w-full rounded-2xl border border-border object-contain"
            />
          )}

          <button
            type="button"
            disabled={pending || (hasCredits && !file)}
            onClick={() => void handleRunAnalysis()}
            className={`mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-neon)] px-8 text-base font-semibold text-neon-foreground shadow smooth hover:-translate-y-0.5 hover:glow-neon disabled:pointer-events-none disabled:opacity-50 cursor-pointer ${
              hasCredits ? "cta-pulse" : ""
            }`}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Brain className="h-4 w-4" />
            )}
            <span>{pending ? "Analysing your slip…" : "RUN ANALYSIS"}</span>
          </button>
        </div>

        {result && !hasTwoPicks && (
          <section className="glass mt-6 rounded-3xl border-gold/40 p-6 text-center">
            <h2 className="display text-3xl text-gradient-gold">
              NOT ENOUGH FIXTURES
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              We could only read fewer than two clear games in this screenshot,
              so no prediction was generated and no Diamond was used. Upload a
              sharper image showing at least two fixtures.
            </p>
          </section>
        )}

        {result && hasTwoPicks && (
          <section className="mt-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="display text-3xl text-gradient-gold">
                TOP 2 PICKS
              </h2>
              <span className="rounded-full bg-neon/15 px-3 py-1 text-xs font-bold text-neon">
                {result.confidence}% confidence
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {picks.map((pick, idx) => {
                const teams = splitFixtureTeams(pick.fixture);
                return (
                  <article
                    key={idx}
                    className="glass rounded-3xl border-gold/30 p-5 smooth hover:border-gold/70"
                  >
                    <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                      Game {idx + 1}
                    </p>
                    {teams ? (
                      <FixtureDisplay
                        home={teams[0]}
                        away={teams[1]}
                        className="mt-1.5 text-base"
                      />
                    ) : (
                      <h3 className="mt-1 text-base font-semibold leading-snug text-gold">
                        {pick.fixture || "N/A"}
                      </h3>
                    )}

                    <p className="mt-3 text-[10px] uppercase tracking-widest text-gold">
                      {pick.market || "Prediction"}
                    </p>
                    <p className="display text-4xl leading-none text-neon sm:text-5xl">
                      {pick.prediction || "N/A"}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
                      {pick.odds && pick.odds !== "N/A" && (
                        <span className="rounded-full border border-border/60 px-2 py-0.5">
                          Odds {pick.odds}
                        </span>
                      )}
                      {Boolean(pick.confidence) && (
                        <span className="rounded-full bg-gold/15 px-2 py-0.5 text-gold">
                          {pick.confidence}% sure
                        </span>
                      )}
                    </div>

                    {pick.reason && (
                      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                        {pick.reason}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
              AI estimate — not financial advice. Bet responsibly (18+).
            </p>
          </section>
        )}
      </main>

      <NoDiamondsModal
        open={noDiamondsOpen}
        onClose={() => setNoDiamondsOpen(false)}
        onBuyDiamonds={() => {
          setNoDiamondsOpen(false);
          navigate("/pricing");
        }}
      />

      <Footer />
    </div>
  );
}
