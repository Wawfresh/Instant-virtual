import { useState } from "react";
import type { CSSProperties } from "react";
import { Check, Crown, Gem, Sparkles } from "lucide-react";
import type { PlanPackage } from "../types/site";

interface PricingSectionProps {
  plans: PlanPackage[];
  loading?: boolean;
  onSelect: (plan: PlanPackage) => void;
  onHoverPlan?: (plan: PlanPackage | null) => void;
  ctaLabel?: string;
}

function getPlanIcon(name: string) {
  switch (name.toLowerCase()) {
    case "platinum":
      return Sparkles;
    case "diamond":
      return Gem;
    default:
      return Crown;
  }
}

function getPlanColorVar(plan: PlanPackage): string {
  if (plan.price <= 300) return "var(--neon)";
  if (plan.price <= 500) return "var(--lux)";
  return "var(--gold)";
}

export function PricingSection({
  plans,
  loading = false,
  onSelect,
  onHoverPlan,
  ctaLabel = "Purchase",
}: PricingSectionProps) {
  const [hovered, setHovered] = useState<PlanPackage | null>(null);

  const handleHover = (plan: PlanPackage | null) => {
    setHovered(plan);
    onHoverPlan?.(plan);
  };

  return (
    <section
      id="pricing"
      className="mx-auto w-full max-w-6xl overflow-x-clip px-4 py-16"
    >
      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-gold">
          Diamond packages
        </p>
        <h2 className="display mt-3 text-4xl sm:text-5xl">
          UNLOCK THE <span className="text-gradient-gold">VAULT</span>
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Hover a package to preview exactly what lands in your app.
        </p>
      </div>

      <div className="mt-10 grid gap-6">
        <div className="grid gap-5 sm:grid-cols-3">
          {loading &&
            [0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-3xl bg-surface-2"
              />
            ))}

          {!loading &&
            plans.map((plan) => {
              const Icon = getPlanIcon(plan.name);
              const isHovered = hovered?.id === plan.id;
              const colorVar = getPlanColorVar(plan);

              return (
                <div
                  key={plan.id}
                  onMouseEnter={() => handleHover(plan)}
                  onMouseLeave={() => handleHover(null)}
                  onFocus={() => handleHover(plan)}
                  tabIndex={0}
                  style={{ "--pkg": colorVar } as CSSProperties}
                  className={`glass price-neon relative flex min-w-0 flex-col rounded-3xl p-6 smooth outline-none ${
                    isHovered
                      ? "-translate-y-2 sm:scale-[1.03] glow-lux"
                      : "hover:-translate-y-1"
                  }`}
                >
                  {plan.is_popular && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-lux px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-lux-foreground shadow-[0_0_18px_-4px_var(--lux)]">
                      Popular
                    </span>
                  )}

                  <Icon
                    className="h-7 w-7 smooth"
                    style={{
                      color: isHovered ? colorVar : "var(--muted-foreground)",
                    }}
                    aria-hidden="true"
                  />

                  <h3 className="display mt-3 text-3xl">{plan.name}</h3>

                  <p
                    className="mt-1 text-3xl font-bold"
                    style={{ color: colorVar }}
                  >
                    GH₵{plan.price.toLocaleString()}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {plan.credits} analysis Diamonds
                  </p>

                  <ul className="mt-4 flex-1 space-y-2">
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs text-muted-foreground"
                      >
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lux"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => onSelect(plan)}
                    style={{
                      borderColor: `color-mix(in oklab, ${colorVar} 70%, transparent)`,
                      background: `linear-gradient(135deg, color-mix(in oklab, ${colorVar} 22%, transparent), color-mix(in oklab, var(--lux) 14%, transparent))`,
                      color: colorVar,
                    }}
                    className="price-neon-cta mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold uppercase tracking-[0.18em] [text-shadow:0_0_14px_color-mix(in_oklab,var(--pkg,var(--gold))_75%,transparent)] cursor-pointer"
                  >
                    {ctaLabel}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}
