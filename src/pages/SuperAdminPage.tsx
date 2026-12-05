import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  Crown,
  Gem,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { ContactAdminButton, Navbar } from "../components/Navbar";
import {
  AdminAuthGate,
  MemberManager,
  ReferralCard,
  RegistrationFeePanel,
  ShinobiPayPanel,
} from "../components/AdminPortalShared";
import type { AdminOverviewPayload } from "../types/site";

export function SuperAdminPage() {
  const { user, token, isOwner, authLoading } = useApp();
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchOverview = useCallback(async () => {
    if (!token || !isOwner) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverviewPayload;
      setOverview(data);
    } finally {
      setLoading(false);
    }
  }, [token, isOwner]);

  useEffect(() => {
    if (isOwner && token) {
      void fetchOverview();
    }
  }, [isOwner, token, fetchOverview]);

  if (authLoading) {
    return (
      <div className="relative min-h-screen">
        <Navbar />
        <div className="mx-auto max-w-5xl px-4 py-10">
          <p className="mb-4 text-center text-sm text-muted-foreground">
            Loading super admin portal…
          </p>
          <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />
        </div>
      </div>
    );
  }

  if (!user || !token || !isOwner) {
    return (
      <div className="relative min-h-screen">
        <Navbar />
        <main className="vault-bg min-h-[calc(100vh-4rem)]">
          <AdminAuthGate requireOwner={true} />
        </main>
      </div>
    );
  }

  const users = overview?.users ?? [];
  const payments = overview?.payments ?? [];

  const kpis = [
    {
      label: "Total Members",
      value: String(users.length),
      icon: Users,
      tone: "gold" as const,
    },
    {
      label: "Approved Accounts",
      value: String(users.filter((u) => u.is_verified).length),
      icon: UserCheck,
      tone: "neon" as const,
    },
    {
      label: "Pending Payments",
      value: String(payments.filter((p) => p.status === "pending").length),
      icon: Clock,
      tone: "red" as const,
    },
    {
      label: "Diamonds Held",
      value: String(users.reduce((s, u) => s + (u.credits ?? 0), 0)),
      icon: Gem,
      tone: "gold" as const,
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Navbar />

      <main className="mx-auto max-w-6xl overflow-x-clip px-4 py-10 vault-bg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="display text-4xl sm:text-5xl">
            SUPER ADMIN <span className="text-lux">PORTAL</span>
          </h1>
          <ContactAdminButton size="sm" />
        </div>

        <p className="mt-2 text-sm text-muted-foreground">
          Owner-only controls — gateway keys, the registration fee, Diamonds and
          member passwords.
        </p>

        {/* Portal Switcher */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link
            to="/admin"
            className="glass rounded-3xl border border-border/60 p-4 transition hover:border-lux/50"
          >
            <div className="flex items-center gap-2 text-lux">
              <ShieldCheck className="h-5 w-5" />
              <p className="text-sm font-bold">Admin Portal</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Overview, payments, members and site settings — for admins and the
              owner.
            </p>
          </Link>

          <div className="glass rounded-3xl border border-lux/50 bg-lux/10 p-4">
            <div className="flex items-center gap-2 text-lux">
              <Crown className="h-5 w-5" />
              <p className="text-sm font-bold">Super Admin Portal</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              You are here — owner-only controls. Admins cannot open this
              portal.
            </p>
          </div>
        </div>

        {/* Signed in as */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
            Signed in as
          </h2>
          <div className="glass mt-3 rounded-3xl border border-lux/30 p-4">
            <p className="text-sm font-bold">{user.full_name || "Owner"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{user.email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-lux/15 px-2.5 py-1 text-[10px] font-bold uppercase text-lux">
                Owner
              </span>
              <span className="rounded-full bg-neon/15 px-2.5 py-1 text-[10px] font-bold uppercase text-neon">
                Super admin session active
              </span>
            </div>
          </div>
        </section>

        {/* Referral Card */}
        <div className="mt-6">
          <ReferralCard user={user} />
        </div>

        {/* Overview KPIs */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
            Overview
          </h2>
          {loading && !overview ? (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl bg-surface-2"
                />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {kpis.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`rounded-2xl border bg-surface-2/70 p-4 ${
                      item.tone === "neon"
                        ? "border-neon/25"
                        : item.tone === "red"
                        ? "border-destructive/30"
                        : "border-lux/25"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${
                        item.tone === "neon"
                          ? "text-neon"
                          : item.tone === "red"
                          ? "text-destructive"
                          : "text-lux"
                      }`}
                    />
                    <p
                      className={`mt-3 text-2xl font-extrabold leading-none tabular-nums sm:text-3xl ${
                        item.tone === "neon"
                          ? "text-neon"
                          : item.tone === "red"
                          ? "text-destructive"
                          : "text-lux"
                      }`}
                    >
                      {item.value}
                    </p>
                    <p className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground sm:text-xs">
                      {item.label}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Members — Add Diamonds & Reset Password */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
            Members — Add Diamonds &amp; Reset Password
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Owner-only: adjust any member&apos;s Diamonds (+1 by default) and
            reset member passwords from the Edit dialog.
          </p>
          <div className="mt-4">
            <MemberManager
              users={users}
              token={token}
              isOwner={true}
              ownerControls={true}
              onMutated={fetchOverview}
            />
          </div>
        </section>

        {/* ShinobiPay */}
        {overview && (
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
              ShinobiPay
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              Live gateway keys and switch for instant MoMo payments and the
              registration fee.
            </p>
            <div className="mx-auto mt-4 max-w-2xl">
              <div className="glass rounded-2xl border-lux/30 p-4 sm:p-5">
                <ShinobiPayPanel
                  settings={overview.settings.shinobiPay}
                  token={token}
                  onSaved={fetchOverview}
                />
              </div>
            </div>
          </section>
        )}

        {/* Registration Fee */}
        {overview && (
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
              Registration Fee
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              One-time registration fee for new accounts (amount is editable
              below). Off by default — turning it on gates new sign-ups until
              they pay.
            </p>
            <div className="mx-auto mt-4 max-w-2xl">
              <div className="glass rounded-2xl border-lux/30 p-4 sm:p-5">
                <RegistrationFeePanel
                  settings={overview.settings.registrationFee}
                  token={token}
                  onSaved={fetchOverview}
                />
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
