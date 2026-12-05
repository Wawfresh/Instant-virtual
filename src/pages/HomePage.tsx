import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Camera,
  MessageCircle,
  Share2,
  Smartphone,
  Trophy,
  Zap,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { WinTicker } from "../components/WinTicker";
import { PhoneMockup } from "../components/PhoneMockup";
import { PricingSection } from "../components/PricingSection";
import type { PlanPackage } from "../types/site";

const STEPS = [
  {
    step: "STEP 01",
    icon: Smartphone,
    title: "Open SportyBet",
    text: "Go to Instant Football virtual games.",
  },
  {
    step: "STEP 02",
    icon: Camera,
    title: "Take a Screenshot",
    text: "Capture the matches displayed on your phone.",
  },
  {
    step: "STEP 03",
    icon: Share2,
    title: "Upload Your Screenshot",
    text: "We read the fixtures straight off your screenshot.",
  },
  {
    step: "STEP 04",
    icon: Trophy,
    title: "View Your Results",
    text: "Get your predicted picks instantly, then play them.",
  },
];

export function HomePage() {
  const { siteData, siteLoading, user } = useApp();
  const navigate = useNavigate();
  const [hoveredPlan, setHoveredPlan] = useState<PlanPackage | null>(null);

  const handleSelectPlan = (plan: PlanPackage) => {
    if (!user) {
      navigate("/auth?mode=signup");
      return;
    }
    navigate(`/payment?plan=${encodeURIComponent(plan.id)}`);
  };

  const rawContactUrl = siteData.contactAdmin.url?.trim() ?? "";
  const telegramChatUrl =
    !rawContactUrl || rawContactUrl === "https://t.me/"
      ? "https://t.me/stanleyvirtual"
      : rawContactUrl;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Navbar />

      <main>
        {/* Hero + Win Ticker */}
        <section className="relative overflow-hidden vault-bg">
          <WinTicker config={siteData.winTicker} />

          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-2 lg:items-center lg:py-20">
            <div className="min-w-0 text-left">
              <span className="animate-fade-in inline-flex items-center gap-2 rounded-xl border border-lux/60 bg-surface-2/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-lux">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/70" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold" />
                </span>
                Live AI Predictions
              </span>

              <div className="animate-fade-in mt-5 flex items-center gap-3 sm:gap-4">
                <img
                  src={siteData.images.emblem}
                  alt="Instant Football emblem"
                  className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_0_16px_color-mix(in_oklab,var(--gold)_45%,transparent)] sm:h-16 sm:w-16 lg:h-20 lg:w-20"
                  loading="eager"
                />
                <h1 className="text-4xl font-black italic uppercase leading-[0.85] tracking-tight sm:text-5xl lg:text-6xl">
                  <span className="block text-foreground">INSTANT</span>
                  <span className="block text-gold [text-shadow:0_0_14px_color-mix(in_oklab,var(--gold)_45%,transparent),0_0_28px_color-mix(in_oklab,var(--gold)_25%,transparent)]">
                    VIRTUALS
                  </span>
                </h1>
              </div>

              <p className="mt-4 text-2xl font-bold italic text-lux sm:text-3xl">
                SportyBet — Instant Football
              </p>

              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
                Upload a SportyBet Instant Football screenshot and get an instant
                pick for every fixture shown — fast and simple.
              </p>

              <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
                <Link
                  to={user ? "/dashboard" : "/auth?mode=signup"}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-8 text-base font-semibold text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold sm:w-auto"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>Start Winning — Free</span>
                </Link>

                <Link
                  to={user ? "/dashboard" : "/auth?mode=login"}
                  className="glass inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-8 text-base font-medium text-foreground smooth hover:-translate-y-0.5 hover:border-gold/60 sm:w-auto"
                >
                  {user ? "Dashboard" : "Login"}
                </Link>
              </div>
            </div>

            {/* Dual Floating Phone Mockups */}
            <div className="animate-float flex items-center justify-center gap-3 sm:gap-5">
              <PhoneMockup
                plan={hoveredPlan}
                fallbackImage={siteData.images.heroPreview}
              />
              <PhoneMockup
                plan={null}
                fallbackImage={siteData.images.phoneMockup2}
              />
            </div>
          </div>
        </section>

        {/* 4 Steps Section */}
        <section className="mx-auto w-full max-w-[640px] px-5 py-16 sm:px-6">
          <div className="space-y-5">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-[30px] border border-primary/45 bg-surface-2/80 p-6 shadow-[0_0_22px_-4px_color-mix(in_oklab,var(--primary)_65%,transparent)] transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-[0_0_38px_-4px_color-mix(in_oklab,var(--primary)_85%,transparent)] sm:p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/15">
                    <Icon className="h-6 w-6 text-gold" aria-hidden="true" />
                  </div>
                  <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.25em] text-lux">
                    {item.step}
                  </p>
                  <h3 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-base text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Diamond Packages Section */}
        <PricingSection
          plans={siteData.plans}
          loading={siteLoading}
          onSelect={handleSelectPlan}
          onHoverPlan={setHoveredPlan}
          ctaLabel="Purchase"
        />
      </main>

      {/* Floating Bottom-Right Telegram Chatbox */}
      <a
        href={telegramChatUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with @stanleyvirtual on Telegram"
        title="Chat @stanleyvirtual on Telegram"
        className="fixed bottom-6 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-gold/40 bg-gold text-gold-foreground shadow-[0_8px_28px_-4px_color-mix(in_oklab,var(--gold)_85%,transparent)] transition-all duration-300 hover:scale-105 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95 sm:bottom-7 sm:right-7"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
      </a>

      <Footer />
    </div>
  );
}
