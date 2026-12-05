import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Crown,
  Gem,
  Globe,
  Layers,
  ReceiptText,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { ContactAdminButton, Navbar } from "../components/Navbar";
import {
  AdminAuthGate,
  AdminSettingsPanel,
  MemberManager,
  ReferralCard,
} from "../components/AdminPortalShared";
import type { AdminOverviewPayload } from "../types/site";

type AdminTab = "overview" | "payments" | "users" | "settings";

type ControlAction =
  | { kind: "tab"; tab: AdminTab }
  | { kind: "users"; filter: "all" | "inactive" }
  | { kind: "settings"; section: string };

function startOfTodayMs() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function AdminPage() {
  const { user, token, isAdmin, isOwner, authLoading, notify } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [userFilter, setUserFilter] = useState<"all" | "inactive">("all");
  const [settingsSection, setSettingsSection] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    if (!token || !isAdmin) return;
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
  }, [token, isAdmin]);

  useEffect(() => {
    if (isAdmin && token) {
      void fetchOverview();
    }
  }, [isAdmin, token, fetchOverview]);

  const handlePaymentAction = async (
    paymentId: string,
    action: "approve" | "reject"
  ) => {
    if (!token) return;
    setBusyPaymentId(paymentId);
    try {
      const res = await fetch(
        `/api/admin/payments/${encodeURIComponent(paymentId)}/action`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action,
            note:
              action === "approve"
                ? "Manual payment approved"
                : "Screenshot rejected",
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not update this payment");
      }
      notify(
        "success",
        action === "approve"
          ? "Payment approved and Diamonds credited"
          : "Payment rejected"
      );
      await fetchOverview();
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not update this payment"
      );
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleControlAction = (action: ControlAction) => {
    if (action.kind === "tab") {
      setActiveTab(action.tab);
    } else if (action.kind === "users") {
      setUserFilter(action.filter);
      setActiveTab("users");
    } else if (action.kind === "settings") {
      setSettingsSection(action.section);
      setActiveTab("settings");
    }
  };

  if (authLoading) {
    return (
      <div className="relative min-h-screen">
        <Navbar />
        <div className="mx-auto max-w-5xl px-4 py-10">
          <p className="mb-4 text-center text-sm text-muted-foreground">
            Loading admin console…
          </p>
          <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />
        </div>
      </div>
    );
  }

  if (!user || !token || !isAdmin) {
    return (
      <div className="relative min-h-screen">
        <Navbar />
        <main className="vault-bg min-h-[calc(100vh-4rem)]">
          <AdminAuthGate requireOwner={false} />
        </main>
      </div>
    );
  }

  const users = overview?.users ?? [];
  const payments = overview?.payments ?? [];
  const fxRate = overview?.settings.nigeriaManual.fallbackRate ?? 105;

  const todayMs = startOfTodayMs();
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const approvedPayments = payments.filter((p) => p.status === "approved");
  const totalGhs = approvedPayments.reduce(
    (sum, p) =>
      sum +
      (p.currency === "NGN" ? Number(p.amount) / fxRate : Number(p.amount)),
    0
  );
  const todayGhs = approvedPayments
    .filter((p) => new Date(p.created_at).getTime() >= todayMs)
    .reduce(
      (sum, p) =>
        sum +
        (p.currency === "NGN" ? Number(p.amount) / fxRate : Number(p.amount)),
      0
    );

  const fmtMoney = (val: number, symbol: string) =>
    `${symbol}${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  const kpiCards = [
    {
      label: "Total Members",
      value: users.length.toLocaleString(),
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
      label: "Diamonds Issued",
      value: String(
        approvedPayments.reduce((s, p) => s + (p.credits_requested ?? 0), 0)
      ),
      icon: Sparkles,
      tone: "neon" as const,
    },
    {
      label: "Diamonds Held",
      value: String(users.reduce((s, u) => s + (u.credits ?? 0), 0)),
      icon: Gem,
      tone: "gold" as const,
    },
    {
      label: "Total Approved Revenue",
      value: fmtMoney(totalGhs, "GH₵"),
      icon: Wallet,
      tone: "gold" as const,
    },
    {
      label: "New Members This Week",
      value: String(
        users.filter((u) => new Date(u.created_at).getTime() >= weekAgoMs)
          .length
      ),
      icon: UserPlus,
      tone: "neon" as const,
    },
    {
      label: "Inactive Accounts",
      value: String(users.filter((u) => !u.is_active).length),
      icon: UserX,
      tone: "red" as const,
    },
    {
      label: "Revenue Today — Ghana",
      value: fmtMoney(todayGhs, "GH₵"),
      icon: CalendarDays,
      tone: "gold" as const,
    },
    {
      label: "Revenue Today — Nigeria",
      value: fmtMoney(todayGhs * fxRate, "₦"),
      icon: Globe,
      tone: "neon" as const,
    },
    {
      label: "All-Time — Ghana",
      value: fmtMoney(totalGhs, "GH₵"),
      icon: TrendingUp,
      tone: "gold" as const,
    },
    {
      label: "All-Time — Nigeria",
      value: fmtMoney(totalGhs * fxRate, "₦"),
      icon: Banknote,
      tone: "neon" as const,
    },
  ];

  const adminControls: Array<{
    title: string;
    description: string;
    icon: typeof Users;
    tone: "gold" | "neon";
    action: ControlAction;
  }> = [
    {
      title: "Manage Users",
      description: "View members, verify, activate or deactivate accounts.",
      icon: Users,
      tone: "gold",
      action: { kind: "users", filter: "all" },
    },
    {
      title: "Approve / Reject Payments",
      description: "Review screenshots and confirm Diamond purchases.",
      icon: CheckCircle2,
      tone: "neon",
      action: { kind: "tab", tab: "payments" },
    },
    {
      title: "Add or Deduct Diamonds",
      description: "Adjust any member's Diamond balance manually.",
      icon: Gem,
      tone: "gold",
      action: { kind: "users", filter: "all" },
    },
    {
      title: "Diamond Packages & Pricing",
      description: "Edit package names, prices and Diamond amounts.",
      icon: Layers,
      tone: "neon",
      action: { kind: "settings", section: "pricing" },
    },
    {
      title: "Ghana Payment Details",
      description: "Ghana CTA label, account name and number.",
      icon: CreditCard,
      tone: "gold",
      action: { kind: "settings", section: "ghanaManual" },
    },
    {
      title: "Nigeria Payment Details",
      description: "Nigeria CTA, bank details and live conversion.",
      icon: Globe,
      tone: "neon",
      action: { kind: "settings", section: "nigeriaManual" },
    },
    {
      title: "Payment Network (MTN / Telecel)",
      description: "Switch the mobile money provider shown to members.",
      icon: Smartphone,
      tone: "gold",
      action: { kind: "settings", section: "ghanaManual" },
    },
    {
      title: "View Transactions",
      description: "Full history of submitted and reviewed payments.",
      icon: ReceiptText,
      tone: "neon",
      action: { kind: "tab", tab: "payments" },
    },
    {
      title: "Manage Inactive Accounts",
      description: "Deactivated members and reactivation controls.",
      icon: UserX,
      tone: "gold",
      action: { kind: "users", filter: "inactive" },
    },
    {
      title: "Edit Site Settings",
      description: "Hero, ticker, reviews, links and images.",
      icon: Settings,
      tone: "neon",
      action: { kind: "tab", tab: "settings" },
    },
  ];

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "payments", label: "Payments" },
    { id: "users", label: "Members" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Navbar />

      <main className="mx-auto max-w-6xl overflow-x-clip px-4 py-10 vault-bg">
        {/* Top Title Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="display text-4xl sm:text-5xl">
            ADMIN <span className="text-lux">CONSOLE</span>
          </h1>
          <ContactAdminButton size="sm" />
        </div>

        {/* Portal Switcher Cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="glass rounded-3xl border border-lux/50 bg-lux/10 p-4">
            <div className="flex items-center gap-2 text-lux">
              <ShieldCheck className="h-5 w-5" />
              <p className="text-sm font-bold">Admin Portal</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              You are here — overview, payments, members and site settings.
            </p>
          </div>

          <Link
            to="/super-admin"
            className="glass rounded-3xl border border-border/60 p-4 transition hover:border-lux/50"
          >
            <div className="flex items-center gap-2 text-lux">
              <Crown className="h-5 w-5" />
              <p className="text-sm font-bold">Super Admin Portal</p>
              {!isOwner && (
                <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                  Owner only
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Gateway keys, registration fee, Diamonds and member passwords —
              the owner only.
            </p>
          </Link>
        </div>

        {/* Referral Card */}
        <div className="mt-6">
          <ReferralCard user={user} />
        </div>

        {/* Tabs Navigation */}
        <div className="mt-6">
          <div
            role="tablist"
            className="inline-flex h-auto min-h-10 max-w-full flex-wrap items-center justify-center rounded-xl bg-surface-2/80 p-1 text-muted-foreground"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-background text-foreground shadow"
                      : "hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="mt-5 space-y-8">
              <section>
                <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
                  Overview
                </h2>
                {loading && !overview ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-28 animate-pulse rounded-2xl bg-surface-2"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {kpiCards.map((card) => {
                      const Icon = card.icon;
                      return (
                        <div
                          key={card.label}
                          className={`rounded-2xl border bg-surface-2/70 p-4 transition-colors duration-300 ${
                            card.tone === "neon"
                              ? "border-neon/25 hover:border-neon/70"
                              : card.tone === "red"
                              ? "border-destructive/30 hover:border-destructive/70"
                              : "border-lux/25 hover:border-lux/70"
                          }`}
                        >
                          <Icon
                            className={`h-5 w-5 ${
                              card.tone === "neon"
                                ? "text-neon"
                                : card.tone === "red"
                                ? "text-destructive"
                                : "text-lux"
                            }`}
                          />
                          <p
                            className={`mt-3 text-2xl font-extrabold leading-none tabular-nums sm:text-3xl ${
                              card.tone === "neon"
                                ? "text-neon"
                                : card.tone === "red"
                                ? "text-destructive"
                                : "text-lux"
                            }`}
                          >
                            {card.value}
                          </p>
                          <p className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground sm:text-xs">
                            {card.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-lux">
                  Admin Controls
                </h2>
                <div className="mt-4 space-y-3">
                  {adminControls.map((ctrl) => {
                    const Icon = ctrl.icon;
                    return (
                      <button
                        key={ctrl.title}
                        type="button"
                        onClick={() => handleControlAction(ctrl.action)}
                        className={`glass flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                          ctrl.tone === "neon"
                            ? "border-neon/25 hover:border-neon/70"
                            : "border-lux/25 hover:border-lux/70"
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                              ctrl.tone === "neon"
                                ? "bg-neon/15 text-neon"
                                : "bg-lux/15 text-lux"
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              {ctrl.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {ctrl.description}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* PAYMENTS TAB */}
          {activeTab === "payments" && (
            <div className="mt-5 space-y-3">
              {loading && !overview && (
                <div className="h-24 animate-pulse rounded-3xl bg-surface-2" />
              )}
              {!loading && payments.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No payments submitted yet.
                </p>
              )}
              {payments.map((pay) => (
                <div key={pay.id} className="glass rounded-3xl p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {pay.sender_name || "Member"} ·{" "}
                        {pay.currency === "NGN" ? "₦" : "GH₵"}
                        {Number(pay.amount).toLocaleString()}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-lux">
                        <Gem className="h-3.5 w-3.5" />
                        <span>{pay.credits_requested ?? 0} Diamonds</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Ref: {pay.tx_ref || "—"}
                        {pay.flw_tx_id
                          ? ` · Flutterwave ID ${pay.flw_tx_id}`
                          : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(pay.created_at).toLocaleString()}
                      </p>
                      {pay.admin_note && (
                        <p className="mt-1 text-xs text-destructive">
                          {pay.admin_note}
                        </p>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                        pay.status === "approved"
                          ? "bg-neon/15 text-neon"
                          : pay.status === "pending"
                          ? "bg-lux/15 text-lux"
                          : "bg-destructive/15 text-destructive"
                      }`}
                    >
                      {pay.status === "approved" ? "successful" : pay.status}
                    </span>
                  </div>

                  {pay.screenshot_url && (
                    <a
                      href={pay.screenshot_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 block w-fit"
                    >
                      <img
                        src={pay.screenshot_url}
                        alt="Payment screenshot uploaded by the member"
                        loading="lazy"
                        className="h-32 rounded-xl border border-border object-cover"
                      />
                    </a>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      Admin action:
                    </span>
                    <button
                      type="button"
                      disabled={busyPaymentId === pay.id}
                      onClick={() => void handlePaymentAction(pay.id, "approve")}
                      className="inline-flex h-8 items-center rounded-lg bg-[image:var(--gradient-neon)] px-3 text-xs font-semibold text-neon-foreground shadow smooth hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                      {pay.status === "approved" ? "Re-approve" : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={busyPaymentId === pay.id}
                      onClick={() => void handlePaymentAction(pay.id, "reject")}
                      className="inline-flex h-8 items-center rounded-lg bg-destructive px-3 text-xs font-semibold text-destructive-foreground shadow smooth hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                      {pay.status === "rejected" ? "Re-reject" : "Reject"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* MEMBERS TAB */}
          {activeTab === "users" && (
            <div className="mt-5">
              <MemberManager
                key={userFilter}
                users={users}
                token={token}
                isOwner={isOwner}
                initialFilter={userFilter}
                onMutated={fetchOverview}
              />
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === "settings" && overview && (
            <div className="mt-5">
              <div className="mx-auto max-w-2xl">
                <AdminSettingsPanel
                  settings={overview.settings}
                  token={token}
                  initialSection={settingsSection}
                  onSaved={fetchOverview}
                />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
