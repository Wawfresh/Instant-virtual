import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  Gem,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { ContactAdminButton, Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { PricingSection } from "../components/PricingSection";
import { FixtureDisplay, splitFixtureTeams } from "../components/FixtureDisplay";
import { NoDiamondsModal } from "../components/NoDiamondsModal";
import { prepareScreenshotFile } from "../utils/imageOptimizer";
import {
  resolveSupportedSlipMime,
  submitSlipForAnalysis,
} from "../utils/analyzeSlipClient";
import type { PlanPackage, SlipAnalysisResult } from "../types/site";

export function DashboardPage() {
  const {
    user,
    token,
    siteData,
    siteLoading,
    analyses,
    payments,
    notifications,
    signOut,
    refreshMe,
    refreshSiteData,
    markAllNotificationsRead,
    updateCreditsLocally,
    notify,
  } = useApp();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [latestResult, setLatestResult] = useState<SlipAnalysisResult | null>(
    null
  );
  const [noDiamondsOpen, setNoDiamondsOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth?mode=login", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    void refreshSiteData();
    if (!token) return;
    void refreshMe();
    const onFocus = () => {
      void refreshSiteData();
      void refreshMe();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [token, refreshMe, refreshSiteData]);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const credits = user.credits;
  const hasCredits = credits > 0;
  const firstName = user.full_name.split(" ")[0]?.toUpperCase() || "MEMBER";

  const statusInfo = user.is_suspended
    ? {
        label: "SUSPENDED",
        tone: "text-destructive",
        sub: "Contact the admin to restore access",
      }
    : user.is_verified && user.is_active
    ? {
        label: "ACTIVE",
        tone: "text-green-500",
        sub: "Full access unlocked",
      }
    : {
        label: "UNVERIFIED",
        tone: "text-gold",
        sub: "Verify your account to unlock full access",
      };

  const handleSignOut = async () => {
    await signOut();
    navigate("/", { replace: true });
  };

  const handleSelectPlan = (plan: PlanPackage) => {
    navigate(`/payment?plan=${encodeURIComponent(plan.id)}`);
  };

  const runSlipAnalysis = async (file: File | undefined | null) => {
    if (!file) return;
    const supportedMime = resolveSupportedSlipMime(file);
    if (!supportedMime) {
      setUploadError("Unsupported file — upload a PNG, JPG, or WebP screenshot.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError("Image is too large — keep it under 15MB.");
      return;
    }
    if (!hasCredits) {
      setNoDiamondsOpen(true);
      notify("error", "No Diamonds");
      return;
    }
    if (!token) {
      setUploadError("Sign in again to continue.");
      return;
    }

    setUploadError(null);
    setLatestResult(null);
    setSelectedName(file.name);
    setAnalyzing(true);

    try {
      const prepared = await prepareScreenshotFile(file, supportedMime);
      setPreviewUrl(prepared.previewUrl);

      const data = await submitSlipForAnalysis(
        token,
        prepared.base64,
        prepared.mimeType
      );

      setLatestResult(data.result);
      if (typeof data.creditsLeft === "number") {
        updateCreditsLocally(data.creditsLeft);
      }
      await refreshMe();

      if (!data.result.enough_games) {
        notify(
          "error",
          "Not enough readable fixtures — no Diamond was used."
        );
      } else {
        notify("success", "Prediction ready");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      if (/no diamonds|insufficient diamonds/i.test(msg)) {
        setNoDiamondsOpen(true);
      }
      setUploadError(msg);
      notify("error", msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (analyzing) return;
    if (!hasCredits) {
      setNoDiamondsOpen(true);
      notify("error", "No Diamonds");
      return;
    }
    void runSlipAnalysis(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Navbar />

      <main className="vault-bg overflow-x-clip">
        <div className="mx-auto max-w-6xl px-4 py-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-gold">
                Welcome back
              </p>
              <h1 className="display text-4xl sm:text-5xl">{firstName}</h1>
            </div>

            <div className="relative flex flex-wrap items-center gap-2">
              <ContactAdminButton size="sm" />

              {/* Notifications Popover */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative grid h-9 w-9 place-items-center rounded-xl glass text-foreground smooth hover:border-gold/60 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground shadow-[0_0_12px_color-mix(in_oklab,var(--primary)_70%,transparent)]">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="glass absolute right-0 top-11 z-40 w-[min(20rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/80 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
                      <p className="text-sm font-semibold uppercase tracking-widest">
                        Notifications
                      </p>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead()}
                          className="inline-flex items-center gap-1 text-xs text-gold hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Mark all read</span>
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-muted-foreground">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((item) => (
                          <div
                            key={item.id}
                            className={`border-b border-border/40 px-4 py-3 ${
                              item.read ? "opacity-60" : ""
                            }`}
                          >
                            <p className="text-sm font-semibold">{item.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.body}
                            </p>
                            <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                              {new Date(item.created_at).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="glass inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-foreground smooth hover:border-gold/60 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* 3 KPI Stat Cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="glass min-w-0 rounded-3xl p-5 smooth hover:-translate-y-1 hover:border-neon/60">
              <Gem className="h-6 w-6 text-neon" aria-hidden="true" />
              <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
                Diamond balance
              </p>
              <p className="display text-6xl text-gradient-neon [text-shadow:0_0_22px_color-mix(in_oklab,var(--neon)_55%,transparent)]">
                {credits}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                1 Diamond per AI analysis
              </p>
            </div>

            <div className="glass min-w-0 rounded-3xl p-5 smooth hover:-translate-y-1 hover:border-neon/60">
              <ShieldCheck className="h-6 w-6 text-neon" aria-hidden="true" />
              <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
                Account status
              </p>
              <p className={`display text-3xl ${statusInfo.tone}`}>
                {statusInfo.label}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {statusInfo.sub}
              </p>
            </div>

            <div className="glass min-w-0 rounded-3xl p-5 smooth hover:-translate-y-1 hover:border-gold/60">
              <Sparkles className="h-6 w-6 text-gold" aria-hidden="true" />
              <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
                Analyses run
              </p>
              <p className="display text-5xl">{analyses.length}</p>
            </div>
          </div>

          {/* Live Games Quick AI Uploader Card */}
          <div className="mt-6">
            <section
              aria-labelledby="live-games-heading"
              className="relative overflow-hidden rounded-[32px] border border-gold/40 bg-[linear-gradient(140deg,color-mix(in_oklab,var(--gold)_16%,transparent),rgba(0,0,0,0.85)_55%,rgba(0,0,0,0.95))] p-6 shadow-[0_0_60px_-24px_color-mix(in_oklab,var(--gold)_85%,transparent)] sm:p-8"
            >
              <header className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/70" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold shadow-[0_0_10px_var(--gold)]" />
                  </span>
                  <h2
                    id="live-games-heading"
                    className="text-[11px] font-bold uppercase tracking-[0.32em] text-foreground/90"
                  >
                    Live Games
                  </h2>
                </div>

                <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-neon/40 bg-surface-2/70 px-3 py-1 text-xs font-bold text-neon [text-shadow:0_0_12px_color-mix(in_oklab,var(--neon)_60%,transparent)]">
                  <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{credits}</span>
                </span>
              </header>

              <div className="mt-3 flex items-center justify-between gap-4">
                <div className="flex flex-col justify-center leading-none">
                  <span className="text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
                    Instant
                  </span>
                  <span className="mt-0.5 text-xl font-black uppercase italic tracking-tight text-foreground sm:text-2xl">
                    Virtuals
                  </span>
                </div>
                <img
                  src={siteData.images.emblem}
                  alt="Instant Football emblem"
                  className="h-24 w-auto shrink-0 object-contain drop-shadow-[0_0_18px_color-mix(in_oklab,var(--gold)_50%,transparent)] sm:h-28"
                />
              </div>

              <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Upload your screenshot and spend diamonds for instant AI
                predictions.
              </p>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`mt-5 rounded-3xl transition-all duration-300 ${
                  dragging ? "ring-2 ring-gold/70" : ""
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="live-games-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    void runSlipAnalysis(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => {
                    if (!hasCredits) {
                      setNoDiamondsOpen(true);
                      notify("error", "No Diamonds");
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[linear-gradient(180deg,color-mix(in_oklab,var(--gold)_92%,white),var(--gold))] text-base font-black uppercase tracking-[0.15em] text-gold-foreground shadow-[0_14px_40px_-14px_color-mix(in_oklab,var(--gold)_95%,transparent)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Analyzing…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-5 w-5" />
                      <span>Get Prediction</span>
                    </>
                  )}
                </button>
              </div>

              <p className="mt-2.5 text-center text-sm font-extrabold text-green-500">
                You need diamonds to get a prediction.
              </p>

              {uploadError && (
                <p
                  role="alert"
                  className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-foreground"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
                  <span>{uploadError}</span>
                </p>
              )}

              {previewUrl && (
                <figure className="mt-5">
                  <img
                    src={previewUrl}
                    alt="Uploaded betting screenshot preview"
                    className="max-h-80 w-full rounded-2xl border border-border object-contain"
                  />
                  {selectedName && (
                    <figcaption className="mt-2 text-center text-[11px] text-muted-foreground">
                      {selectedName}
                    </figcaption>
                  )}
                </figure>
              )}

              {latestResult && !latestResult.enough_games && (
                <div className="glass mt-5 rounded-2xl border-gold/40 p-5 text-center">
                  <h3 className="display text-2xl text-gradient-gold">
                    NOT ENOUGH FIXTURES
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                    We could only read fewer than two clear games in this
                    screenshot, so no prediction was generated and no Diamond
                    was used.
                  </p>
                </div>
              )}

              {latestResult && latestResult.enough_games && (
                <div className="mt-6">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-black uppercase tracking-[0.25em] text-lux">
                      Prediction
                    </h4>
                    <span className="rounded-full bg-neon/15 px-3 py-1 text-xs font-bold text-neon">
                      {latestResult.confidence}% confidence
                    </span>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {latestResult.picks.map((pick, idx) => {
                      const conf = pick.confidence ?? latestResult.confidence ?? 0;
                      const riskBadge =
                        conf >= 75
                          ? {
                              label: "Low risk",
                              tone: "text-neon border-neon/40 bg-neon/10",
                            }
                          : conf >= 55
                          ? {
                              label: "Medium risk",
                              tone: "text-lux border-lux/40 bg-lux/10",
                            }
                          : {
                              label: "High risk",
                              tone: "text-gold border-gold/40 bg-gold/10",
                            };
                      const teams = splitFixtureTeams(pick.fixture);
                      return (
                        <article
                          key={idx}
                          className="rounded-3xl border border-gold/30 bg-surface-2/80 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-gold/70"
                        >
                          <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                            Match
                          </p>
                          {teams ? (
                            <FixtureDisplay
                              home={teams[0]}
                              away={teams[1]}
                              className="mt-1.5 text-base"
                            />
                          ) : (
                            <h5 className="mt-1 text-base font-semibold leading-snug text-gold">
                              {pick.fixture || "N/A"}
                            </h5>
                          )}

                          <p className="mt-4 text-[10px] uppercase tracking-[0.25em] text-lux">
                            Recommended prediction
                          </p>
                          <p className="text-4xl font-black leading-none text-foreground">
                            {pick.prediction || "N/A"}
                          </p>

                          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                            <div className="rounded-2xl border border-border/60 p-3">
                              <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">
                                Confidence
                              </dt>
                              <dd className="mt-1 text-lg font-bold text-neon tabular-nums">
                                {conf}%
                              </dd>
                            </div>
                            <div className="rounded-2xl border border-border/60 p-3">
                              <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">
                                Market
                              </dt>
                              <dd className="mt-1 text-sm font-bold text-lux">
                                {pick.market || "1X2"}
                              </dd>
                            </div>
                          </dl>

                          {pick.reason && (
                            <>
                              <p className="mt-4 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                                Key analysis
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                {pick.reason}
                              </p>
                            </>
                          )}

                          <span
                            className={`mt-4 inline-flex rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${riskBadge.tone}`}
                          >
                            {riskBadge.label}
                          </span>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="#pricing"
              className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[image:var(--gradient-gold)] px-8 text-sm font-semibold uppercase tracking-[0.2em] text-gold-foreground shadow glow-gold smooth hover:-translate-y-0.5 sm:w-auto"
            >
              <Gem className="h-4 w-4" />
              <span>Buy Diamonds</span>
            </a>

            <Link
              to="/analysis"
              className="glass inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-8 text-sm font-semibold uppercase tracking-[0.16em] text-foreground smooth hover:-translate-y-0.5 hover:border-neon/60 sm:w-auto"
            >
              <Sparkles className="h-4 w-4 text-neon" />
              <span>Full Analysis Studio</span>
            </Link>
          </div>

          {/* Recent Payments & Recent Analyses */}
          <section className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="glass min-w-0 rounded-3xl p-5">
              <h2 className="display text-2xl">RECENT PAYMENTS</h2>
              <div className="mt-4 space-y-3">
                {payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No payments yet.
                  </p>
                ) : (
                  payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-border/60 p-3"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold capitalize">
                          {pay.kind} · {pay.currency === "NGN" ? "₦" : "GH₵"}
                          {pay.amount.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(pay.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${
                          pay.status === "approved"
                            ? "bg-neon/15 text-neon"
                            : pay.status === "rejected"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-gold/15 text-gold"
                        }`}
                      >
                        {pay.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass min-w-0 rounded-3xl p-5">
              <h2 className="display text-2xl">RECENT ANALYSES</h2>
              <div className="mt-4 space-y-3">
                {analyses.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No analyses yet — upload your first slip.
                  </p>
                ) : (
                  analyses.map((item) => {
                    const picks = item.result.picks.slice(0, 2);
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-border/60 p-3 smooth hover:border-neon/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="display text-lg text-lux">
                            {picks.length} {picks.length === 1 ? "PICK" : "PICKS"}
                          </span>
                          <span className="text-xs text-gold">
                            {item.confidence}% confidence
                          </span>
                        </div>
                        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {picks.map((p, idx) => (
                            <li key={idx} className="line-clamp-1">
                              {p.fixture} —{" "}
                              <span className="text-lux">{p.prediction}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>
                            {new Date(item.created_at).toLocaleString()}
                          </span>
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Embedded Diamond Packages */}
        <PricingSection
          plans={siteData.plans}
          loading={siteLoading}
          onSelect={handleSelectPlan}
          ctaLabel="Buy Diamonds"
        />
      </main>

      <NoDiamondsModal
        open={noDiamondsOpen}
        onClose={() => setNoDiamondsOpen(false)}
        onBuyDiamonds={() => {
          setNoDiamondsOpen(false);
          const pricingEl = document.getElementById("pricing");
          if (pricingEl) {
            pricingEl.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            navigate("/pricing");
          }
        }}
      />

      <Footer />
    </div>
  );
}
