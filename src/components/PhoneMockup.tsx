import { useState } from "react";
import { Activity, BadgeCheck, Sparkles, TrendingUp } from "lucide-react";
import type { PlanPackage } from "../types/site";

interface PhoneMockupProps {
  plan?: PlanPackage | null;
  fallbackImage?: string;
}

function getMockupStyles(name?: string) {
  switch ((name ?? "").toLowerCase()) {
    case "platinum":
      return { ring: "border-neon/60", glow: "glow-neon", text: "text-neon" };
    case "diamond":
      return { ring: "border-chart-3/60", glow: "glow-gold", text: "text-chart-3" };
    default:
      return { ring: "border-gold/60", glow: "glow-gold", text: "text-gold" };
  }
}

export function PhoneMockup({ plan, fallbackImage }: PhoneMockupProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const styles = getMockupStyles(plan?.name);
  const showImage = !plan && Boolean(fallbackImage) && !imgFailed;

  return (
    <div
      className={`relative mx-auto w-[148px] max-w-full rounded-[1.85rem] border-2 ${styles.ring} bg-surface p-1.5 smooth ${styles.glow} min-[390px]:w-[164px] sm:w-[196px] sm:rounded-[2rem]`}
      style={{
        transform: plan ? "translateY(-8px) scale(1.02)" : undefined,
      }}
    >
      <div className="absolute left-1/2 top-2 z-10 h-3.5 w-16 -translate-x-1/2 rounded-full bg-background" />
      <div className="relative h-[380px] overflow-hidden rounded-[1.6rem] bg-background">
        {showImage ? (
          <img
            src={fallbackImage}
            alt="Instant Virtuals app preview"
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="flex h-full flex-col gap-3 p-4 pt-10">
            <div className="flex items-center justify-between">
              <span className="display text-lg tracking-widest">VAULT</span>
              <span
                className={`rounded-full border border-border px-2 py-0.5 text-[10px] uppercase ${styles.text}`}
              >
                {plan ? plan.name : "Free look"}
              </span>
            </div>

            <div className="glass rounded-2xl p-3">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Diamond balance
              </p>
              <p className={`display text-4xl ${styles.text}`}>
                {plan ? plan.credits : 0}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {plan
                  ? `GH₵${plan.price.toLocaleString()} package`
                  : "Buy Diamonds to unlock analysis"}
              </p>
            </div>

            <div className="glass rounded-2xl p-3">
              <div className="flex items-center gap-2 text-xs">
                <Sparkles className="h-3.5 w-3.5 text-neon" aria-hidden="true" />
                <span className="font-semibold">AI Analysis</span>
                <span className="ml-auto text-[10px] text-neon">98% est.</span>
              </div>
              <div className="mt-3 space-y-2">
                <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <BadgeCheck className="mt-0.5 h-3 w-3 shrink-0 text-gold" aria-hidden="true" />
                  <span>Upload your slip</span>
                </div>
                <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <BadgeCheck className="mt-0.5 h-3 w-3 shrink-0 text-gold" aria-hidden="true" />
                  <span>Smart market read</span>
                </div>
                <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <BadgeCheck className="mt-0.5 h-3 w-3 shrink-0 text-gold" aria-hidden="true" />
                  <span>Instant verdict</span>
                </div>
              </div>
            </div>

            <div className="glass mt-auto rounded-2xl p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <TrendingUp className="h-3 w-3 text-neon" aria-hidden="true" />
                  Win rate
                </span>
                <span className="font-semibold text-neon">99%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-[image:var(--gradient-neon)] smooth"
                  style={{ width: plan ? `${Math.min(100, 40 + plan.credits * 6)}%` : "40%" }}
                />
              </div>
            </div>

            <div className="grid place-items-center rounded-2xl bg-[image:var(--gradient-neon)] py-3 text-neon-foreground">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                <Activity className="h-4 w-4" aria-hidden="true" />
                AI Analysis
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
