import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Gem,
  KeyRound,
  Link2,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import type {
  AdminSettingsPayload,
  PlanPackage,
  UserProfile,
} from "../types/site";

// ============================================================================
// Admin Login & First-Run Owner Claim Gate
// ============================================================================
export function AdminAuthGate({
  requireOwner = false,
}: {
  requireOwner?: boolean;
}) {
  const { user, isAdmin, isOwner, establishSession, signOut, notify } =
    useApp();

  const [checking, setChecking] = useState(true);
  const [ownerClaimed, setOwnerClaimed] = useState(true);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [showSwitchLogin, setShowSwitchLogin] = useState(false);

  const [fullName, setFullName] = useState("Site Owner");
  const [email, setEmail] = useState("admin@instantvirtualpredictor.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/bootstrap-status")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed"))))
      .then(
        (data: {
          ownerClaimed?: boolean;
          envConfigured?: boolean;
          suggestedEmail?: string;
        }) => {
          if (!active) return;
          setOwnerClaimed(Boolean(data.ownerClaimed));
          setEnvConfigured(Boolean(data.envConfigured));
          if (data.suggestedEmail) setEmail(data.suggestedEmail);
        }
      )
      .catch(() => {
        if (!active) return;
        setOwnerClaimed(true);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isFirstRunSetup = !ownerClaimed && !envConfigured;
  const blockedAsSignedInUser =
    Boolean(user) &&
    !showSwitchLogin &&
    ((requireOwner && !isOwner) || (!requireOwner && !isAdmin));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = isFirstRunSetup
        ? "/api/admin/bootstrap"
        : "/api/admin/login";
      const payload = isFirstRunSetup
        ? { email, password, fullName }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error ?? "Authentication failed.");
      }

      if (requireOwner && data.user.role !== "owner") {
        throw new Error("This portal is restricted to the site owner.");
      }

      await establishSession(data.token, data.user);
      notify(
        "success",
        isFirstRunSetup
          ? "Owner admin account claimed and signed in."
          : "Signed in to Admin Console."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in.";
      setError(msg);
      notify("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-lux" />
        <p className="mt-3 text-sm text-muted-foreground">
          Checking admin access…
        </p>
      </div>
    );
  }

  if (blockedAsSignedInUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="display mt-4 text-3xl">ACCESS DENIED</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {requireOwner
            ? "This portal is restricted to the site owner."
            : "This console is restricted to administrators."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              setShowSwitchLogin(true);
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-semibold uppercase tracking-widest text-gold-foreground shadow smooth hover:-translate-y-0.5 cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            <span>Sign in as Admin</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass rounded-3xl border border-lux/40 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-lux">
          {requireOwner ? (
            <Crown className="h-5 w-5" />
          ) : (
            <ShieldCheck className="h-5 w-5" />
          )}
          <span className="text-[11px] font-bold uppercase tracking-[0.28em]">
            {isFirstRunSetup
              ? "First-Run Owner Setup"
              : requireOwner
              ? "Super Admin Login"
              : "Admin Console Login"}
          </span>
        </div>

        <h1 className="display mt-2 text-3xl sm:text-4xl">
          {isFirstRunSetup ? (
            <>
              CLAIM <span className="text-lux">OWNER ACCESS</span>
            </>
          ) : requireOwner ? (
            <>
              SUPER ADMIN <span className="text-lux">PORTAL</span>
            </>
          ) : (
            <>
              ADMIN <span className="text-lux">CONSOLE</span>
            </>
          )}
        </h1>

        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {isFirstRunSetup
            ? "No owner password is configured yet. Create your owner credentials below to lock and unlock the Admin & Super Admin portals."
            : "Sign in with your administrator or site owner credentials."}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-destructive/60 bg-destructive/10 px-4 py-3 text-xs text-destructive"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isFirstRunSetup && (
            <div className="space-y-1.5">
              <label
                htmlFor="admin-fullname"
                className="text-sm font-medium leading-none"
              >
                Owner name
              </label>
              <input
                id="admin-fullname"
                type="text"
                required
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Site Owner"
                className="flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lux"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="text-sm font-medium leading-none"
            >
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@instantvirtualpredictor.com"
              className="flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lux"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="text-sm font-medium leading-none"
            >
              {isFirstRunSetup ? "Choose owner password" : "Password"}
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={isFirstRunSetup ? 8 : 6}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 pr-10 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lux"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground smooth hover:text-gold cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {isFirstRunSetup && (
              <p className="text-[11px] text-muted-foreground">
                Minimum 8 characters. Once claimed, this setup screen locks automatically.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-6 text-sm font-bold uppercase tracking-wider text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isFirstRunSetup
                ? "Claim Owner & Enter Console"
                : "Sign in to Admin Console"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// Referral Card (exact match to virtualspredictor.com Admin / Super Admin)
// ============================================================================
export function ReferralCard({ user }: { user: UserProfile }) {
  const [copied, setCopied] = useState(false);
  const referralUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth?mode=signup&ref=${encodeURIComponent(
          user.id.slice(0, 8)
        )}`
      : `https://virtualspredictor.com/auth?mode=signup&ref=${user.id.slice(0, 8)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="glass rounded-3xl border border-border/60 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-lux">
        <Link2 className="h-4 w-4" />
        <p className="text-xs font-bold uppercase tracking-[0.25em]">
          Your referral link
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-border/60 bg-surface-2/60 px-3 py-2 text-xs">
          {referralUrl}
        </code>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium text-foreground smooth hover:border-lux/60 hover:text-lux cursor-pointer"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-neon" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>
          Referred accounts show “Referred by {user.full_name || user.email}” on
          their member card.
        </span>
      </p>
    </div>
  );
}

// ============================================================================
// Members Manager (shared between Admin Console & Super Admin Portal)
// ============================================================================
export function MemberManager({
  users,
  token,
  isOwner,
  ownerControls = false,
  initialFilter = "all",
  onMutated,
}: {
  users: UserProfile[];
  token: string;
  isOwner: boolean;
  ownerControls?: boolean;
  initialFilter?: "all" | "inactive";
  onMutated: () => Promise<void>;
}) {
  const { notify } = useApp();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "verified" | "inactive" | "suspended">(
    initialFilter
  );
  const [sortBy, setSortBy] = useState<
    "newest" | "oldest" | "diamonds" | "active"
  >("newest");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create member modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"member" | "admin">("member");
  const [newCredits, setNewCredits] = useState("0");
  const [creating, setCreating] = useState(false);

  // Edit member modal
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<"member" | "admin">("member");
  const [editResetPw, setEditResetPw] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Per-member diamond delta inputs
  const [deltas, setDeltas] = useState<Record<string, string>>({});

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (filter === "verified" && !u.is_verified) return false;
      if (filter === "inactive" && u.is_active) return false;
      if (filter === "suspended" && !u.is_suspended) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === "diamonds") return b.credits - a.credits;
      if (sortBy === "active") {
        return (
          new Date(b.last_active_at || b.created_at).getTime() -
          new Date(a.last_active_at || a.created_at).getTime()
        );
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [users, search, filter, sortBy]);

  const patchUser = async (
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      notify("success", successMsg);
      await onMutated();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
    const arr = new Uint32Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr, (n) => chars[n % chars.length]).join("");
  };

  const handleCreateMember = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: newName,
          email: newEmail,
          password: newPassword,
          role: isOwner ? newRole : "member",
          credits: Number(newCredits) || 0,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not create member.");
      notify("success", "Member account created.");
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("member");
      setNewCredits("0");
      await onMutated();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Creation failed.");
    } finally {
      setCreating(false);
    }
  };

  const openEditDialog = (member: UserProfile) => {
    setEditing(member);
    setEditName(member.full_name);
    setEditEmail(member.email);
    setEditRole(member.role === "admin" ? "admin" : "member");
    setEditResetPw("");
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: editName,
        email: editEmail,
      };
      if (isOwner && editing.role !== "owner") {
        payload.role = editRole;
      }
      if (isOwner && editResetPw.trim()) {
        payload.newPassword = editResetPw.trim();
      }
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(editing.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save changes.");
      notify(
        "success",
        editResetPw.trim()
          ? "Member updated and password reset."
          : "Member details updated."
      );
      setEditing(null);
      await onMutated();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="glass flex flex-wrap items-center gap-3 rounded-3xl p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or account ID…"
            className="flex h-10 w-full rounded-xl border border-input bg-surface-2/60 pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lux"
          />
        </div>

        <select
          value={filter}
          onChange={(e) =>
            setFilter(
              e.target.value as "all" | "verified" | "inactive" | "suspended"
            )
          }
          aria-label="Filter members"
          className="h-10 rounded-xl border border-input bg-surface-2 px-3 text-xs font-medium text-foreground"
        >
          <option value="all">All members</option>
          <option value="verified">Approved / Verified</option>
          <option value="inactive">Inactive accounts</option>
          <option value="suspended">Suspended</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(
              e.target.value as "newest" | "oldest" | "diamonds" | "active"
            )
          }
          aria-label="Sort members"
          className="h-10 rounded-xl border border-input bg-surface-2 px-3 text-xs font-medium text-foreground"
        >
          <option value="newest">Newest members</option>
          <option value="oldest">Oldest members</option>
          <option value="diamonds">Highest Diamonds</option>
          <option value="active">Recently active</option>
        </select>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-4 text-xs font-bold uppercase tracking-wider text-gold-foreground shadow smooth hover:-translate-y-0.5 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>Create member</span>
        </button>
      </div>

      {/* Member Cards */}
      {filtered.length === 0 ? (
        <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">
          No members match this view.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((member) => {
            const deltaVal = Math.max(1, parseInt(deltas[member.id] ?? "1", 10) || 1);
            const isBusy = busyId === member.id;
            return (
              <div
                key={member.id}
                className="glass rounded-3xl border border-border/60 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold">{member.full_name}</p>
                      {member.role === "owner" && (
                        <span className="rounded-full bg-lux/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-lux">
                          Owner
                        </span>
                      )}
                      {member.role === "admin" && (
                        <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-gold">
                          Admin
                        </span>
                      )}
                      {member.is_verified ? (
                        <span className="rounded-full bg-neon/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-neon">
                          Verified
                        </span>
                      ) : (
                        <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-gold">
                          Unverified
                        </span>
                      )}
                      {!member.is_active && (
                        <span className="rounded-full bg-destructive/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-destructive">
                          Inactive
                        </span>
                      )}
                      {member.is_suspended && (
                        <span className="rounded-full bg-destructive/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-destructive">
                          Suspended
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {member.email}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>
                        Registered:{" "}
                        {new Date(member.created_at).toLocaleDateString()}
                      </span>
                      <span>
                        Last active:{" "}
                        {new Date(
                          member.last_active_at || member.created_at
                        ).toLocaleString()}
                      </span>
                      <span className="font-mono">
                        Account ID: {member.id.slice(0, 8)}
                      </span>
                    </div>
                  </div>

                  {/* Diamond Balance Badge */}
                  <div className="flex items-center gap-2 rounded-2xl border border-neon/35 bg-surface-2/80 px-3.5 py-2">
                    <Gem className="h-4 w-4 text-neon" />
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Diamonds
                      </p>
                      <p className="display text-2xl leading-none text-neon tabular-nums">
                        {member.credits}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Controls */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
                  {/* Adjust Diamonds */}
                  <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-2/70 p-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={deltas[member.id] ?? "1"}
                      onChange={(e) =>
                        setDeltas((prev) => ({
                          ...prev,
                          [member.id]: e.target.value.replace(/[^\d]/g, ""),
                        }))
                      }
                      aria-label="Diamonds adjustment amount"
                      className="h-7 w-14 rounded-lg bg-background/60 px-2 text-center text-xs font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void patchUser(
                          member.id,
                          { creditsDelta: deltaVal },
                          `Added +${deltaVal} Diamonds to ${member.full_name}.`
                        )
                      }
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-neon/20 px-2.5 text-[11px] font-bold text-neon smooth hover:bg-neon/30 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void patchUser(
                          member.id,
                          { creditsDelta: -deltaVal },
                          `Deducted ${deltaVal} Diamonds from ${member.full_name}.`
                        )
                      }
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-destructive/15 px-2.5 text-[11px] font-bold text-destructive smooth hover:bg-destructive/25 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                      <span>Deduct</span>
                    </button>
                  </div>

                  {!ownerControls && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchUser(
                            member.id,
                            { is_verified: !member.is_verified },
                            member.is_verified
                              ? "Member marked unverified."
                              : "Member verified."
                          )
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium smooth hover:border-neon/60 hover:text-neon cursor-pointer"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{member.is_verified ? "Unverify" : "Verify"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchUser(
                            member.id,
                            { is_active: !member.is_active },
                            member.is_active
                              ? "Account deactivated."
                              : "Account reactivated."
                          )
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium smooth hover:border-gold/60 hover:text-gold cursor-pointer"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>
                          {member.is_active ? "Deactivate" : "Reactivate"}
                        </span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditDialog(member)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-lux/40 bg-lux/10 px-3 text-xs font-semibold text-lux smooth hover:bg-lux/20 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>
                      {isOwner ? "Edit / Reset password" : "Edit member"}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Member Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="glass w-full max-w-md rounded-3xl border border-lux/40 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="display text-2xl">CREATE MEMBER</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCreateOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface-2 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMember} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Kwame Mensah"
                  className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="member@example.com"
                  className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generatePassword())}
                    className="text-[11px] font-semibold text-lux hover:underline cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">
                    Starter Diamonds
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newCredits}
                    onChange={(e) =>
                      setNewCredits(e.target.value.replace(/[^\d]/g, ""))
                    }
                    className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
                  />
                </div>
                {isOwner && (
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      Role
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) =>
                        setNewRole(e.target.value as "member" | "admin")
                      }
                      className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2 px-3 text-xs"
                    >
                      <option value="member">Member (regular user)</option>
                      <option value="admin">Admin (manages members & payments)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-10 rounded-xl border border-border px-4 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Create member</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member / Reset Password Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="glass w-full max-w-md rounded-3xl border border-lux/40 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="display text-2xl">EDIT MEMBER</h3>
                <p className="text-xs text-muted-foreground">
                  Update the member&apos;s contact information.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setEditing(null)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface-2 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
                />
              </div>

              {isOwner && editing.role !== "owner" && (
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">
                    Account role
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) =>
                      setEditRole(e.target.value as "member" | "admin")
                    }
                    className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2 px-3 text-xs"
                  >
                    <option value="member">Role: Member</option>
                    <option value="admin">
                      Admin (manages members & payments)
                    </option>
                  </select>
                </div>
              )}

              {isOwner && (
                <div className="rounded-2xl border border-lux/30 bg-lux/5 p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-lux">
                      Reset password (Owner only)
                    </label>
                    <button
                      type="button"
                      onClick={() => setEditResetPw(generatePassword())}
                      className="text-[11px] font-semibold text-lux hover:underline cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editResetPw}
                    onChange={(e) => setEditResetPw(e.target.value)}
                    placeholder="Leave blank to keep current password"
                    className="mt-1.5 flex h-9 w-full rounded-xl border border-input bg-background/60 px-3 text-xs font-mono"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-10 rounded-xl border border-border px-4 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
                >
                  {savingEdit && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Save changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Admin Settings Panel (Pricing, Ghana Manual, Nigeria Manual, Ticker, Telegram)
// ============================================================================
export function AdminSettingsPanel({
  settings,
  token,
  initialSection,
  onSaved,
}: {
  settings: AdminSettingsPayload;
  token: string;
  initialSection: string | null;
  onSaved: () => Promise<void>;
}) {
  const { notify, refreshSiteData } = useApp();
  const [planDrafts, setPlanDrafts] = useState<
    Array<PlanPackage & { priceInput: string; creditsInput: string }>
  >(() =>
    settings.plans.map((p) => ({
      ...p,
      priceInput: String(p.price),
      creditsInput: String(p.credits),
    }))
  );
  const [ghana, setGhana] = useState(settings.ghanaManual);
  const [nigeria, setNigeria] = useState(settings.nigeriaManual);
  const [nigeriaRateInput, setNigeriaRateInput] = useState(
    String(settings.nigeriaManual.fallbackRate)
  );
  const [contactAdmin, setContactAdmin] = useState(settings.contactAdmin);
  const [ticker, setTicker] = useState(settings.winTicker);
  const [tickerSpeedInput, setTickerSpeedInput] = useState(
    String(settings.winTicker.speed)
  );
  const [tickerFontSizeInput, setTickerFontSizeInput] = useState(
    String(settings.winTicker.fontSize)
  );
  const [tickerLetterSpacingInput, setTickerLetterSpacingInput] = useState(
    String(settings.winTicker.letterSpacing)
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [liveGhsToNgn, setLiveGhsToNgn] = useState<number | null>(null);

  useEffect(() => {
    setPlanDrafts(
      settings.plans.map((p) => ({
        ...p,
        priceInput: String(p.price),
        creditsInput: String(p.credits),
      }))
    );
    setGhana(settings.ghanaManual);
    setNigeria(settings.nigeriaManual);
    setNigeriaRateInput(String(settings.nigeriaManual.fallbackRate));
    setContactAdmin(settings.contactAdmin);
    setTicker(settings.winTicker);
    setTickerSpeedInput(String(settings.winTicker.speed));
    setTickerFontSizeInput(String(settings.winTicker.fontSize));
    setTickerLetterSpacingInput(String(settings.winTicker.letterSpacing));
  }, [settings]);

  useEffect(() => {
    let active = true;
    fetch("https://open.er-api.com/v6/latest/GHS")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { rates?: { NGN?: number } } | null) => {
        if (!active) return;
        const rate = Number(data?.rates?.NGN);
        if (Number.isFinite(rate) && rate > 0) {
          setLiveGhsToNgn(rate);
        }
      })
      .catch(() => {
        // Fall back quietly to saved nigeria.fallbackRate
      });
    return () => {
      active = false;
    };
  }, []);

  const parsedNigeriaRate = Number(nigeriaRateInput);
  const effectiveGhsToNgn =
    liveGhsToNgn ??
    (Number.isFinite(parsedNigeriaRate) && parsedNigeriaRate > 0
      ? parsedNigeriaRate
      : nigeria.fallbackRate || 105);

  useEffect(() => {
    if (!initialSection) return;
    const el = document.getElementById(`admin-settings-${initialSection}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialSection]);

  const savePartial = async (
    key: string,
    payload: Record<string, unknown>,
    message: string
  ) => {
    setSavingKey(key);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save settings.");
      notify("success", message);
      await Promise.all([onSaved(), refreshSiteData()]);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePlans = () => {
    const nextPlans: PlanPackage[] = [];
    for (const draft of planDrafts) {
      const cleanName = draft.name.trim();
      if (!cleanName) {
        notify("error", "Enter a name for every Diamond package.");
        return;
      }
      if (draft.priceInput.trim() === "") {
        notify("error", `Enter a price for ${cleanName}.`);
        return;
      }
      const parsedPrice = Number(draft.priceInput);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        notify("error", `Enter a valid price for ${cleanName}.`);
        return;
      }
      if (draft.creditsInput.trim() === "") {
        notify("error", `Enter Diamonds for ${cleanName}.`);
        return;
      }
      const parsedCredits = Number(draft.creditsInput);
      if (!Number.isFinite(parsedCredits) || parsedCredits < 1) {
        notify("error", `${cleanName} must include at least 1 Diamond.`);
        return;
      }
      const { priceInput: _p, creditsInput: _c, ...rest } = draft;
      nextPlans.push({
        ...rest,
        name: cleanName,
        price: Math.round(parsedPrice),
        credits: Math.round(parsedCredits),
      });
    }
    void savePartial("pricing", { plans: nextPlans }, "Diamond packages updated.");
  };

  return (
    <div className="space-y-6">
      {/* Diamond Packages & Pricing */}
      <section
        id="admin-settings-pricing"
        className="glass rounded-3xl border border-lux/30 p-5"
      >
        <div className="flex items-center gap-2 text-lux">
          <Gem className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-[0.25em]">
            Diamond Packages &amp; Pricing
          </h3>
        </div>
        <div className="mt-4 space-y-3">
          {planDrafts.map((plan, idx) => {
            const numericPrice = Number(plan.priceInput);
            const previewPrice =
              plan.priceInput.trim() !== "" && Number.isFinite(numericPrice)
                ? numericPrice
                : 0;
            return (
              <div
                key={plan.id}
                className="grid gap-3 rounded-2xl border border-border/60 bg-surface-2/50 p-3 sm:grid-cols-3"
              >
                <div>
                  <label className="text-[11px] text-muted-foreground">
                    Package name
                  </label>
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => {
                      const next = [...planDrafts];
                      next[idx] = { ...plan, name: e.target.value };
                      setPlanDrafts(next);
                    }}
                    className="mt-1 flex h-9 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground">
                    Price (GH₵)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={plan.priceInput}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d]/g, "");
                      const next = [...planDrafts];
                      next[idx] = { ...plan, priceInput: cleaned };
                      setPlanDrafts(next);
                    }}
                    className="mt-1 flex h-9 w-full rounded-xl border border-input bg-background/60 px-3 text-sm tabular-nums"
                  />
                  <p className="mt-1 text-[10px] leading-tight text-muted-foreground tabular-nums">
                    ≈ ₦{Math.round(previewPrice * effectiveGhsToNgn).toLocaleString()} NGN
                    {liveGhsToNgn ? " · live rate" : ""}
                  </p>
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground">
                    Diamonds
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={plan.creditsInput}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d]/g, "");
                      const next = [...planDrafts];
                      next[idx] = { ...plan, creditsInput: cleaned };
                      setPlanDrafts(next);
                    }}
                    className="mt-1 flex h-9 w-full rounded-xl border border-input bg-background/60 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          disabled={savingKey === "pricing"}
          onClick={handleSavePlans}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
        >
          {savingKey === "pricing" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save packages</span>
        </button>
      </section>

      {/* Ghana Payment Details */}
      <section
        id="admin-settings-ghanaManual"
        className="glass rounded-3xl border border-border/60 p-5"
      >
        <div className="flex items-center gap-2 text-lux">
          <Smartphone className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-[0.25em]">
            Ghana Payment Details &amp; Network
          </h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="ghana-payment-network"
              className="text-[11px] text-muted-foreground"
            >
              Payment Network / Bank
            </label>
            <input
              id="ghana-payment-network"
              type="text"
              list="ghana-network-presets"
              maxLength={100}
              value={ghana.network}
              onChange={(e) =>
                setGhana({
                  ...ghana,
                  network: e.target.value,
                })
              }
              placeholder="e.g. MTN Mobile Money, Telecel Cash, Ecobank"
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
            <datalist id="ghana-network-presets">
              <option value="MTN Mobile Money" />
              <option value="Telecel Cash" />
              <option value="AT Money" />
              <option value="Ecobank Ghana" />
              <option value="GCB Bank" />
              <option value="Fidelity Bank" />
            </datalist>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Account name
            </label>
            <input
              type="text"
              value={ghana.accountName}
              onChange={(e) =>
                setGhana({ ...ghana, accountName: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Account number
            </label>
            <input
              type="text"
              value={ghana.accountNumber}
              onChange={(e) =>
                setGhana({ ...ghana, accountNumber: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Button label
            </label>
            <input
              type="text"
              value={ghana.ctaLabel}
              onChange={(e) => setGhana({ ...ghana, ctaLabel: e.target.value })}
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] text-muted-foreground">
              Payment instructions
            </label>
            <textarea
              rows={2}
              value={ghana.instructions}
              onChange={(e) =>
                setGhana({ ...ghana, instructions: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-input bg-surface-2/60 p-3 text-sm"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={savingKey === "ghana"}
          onClick={() => {
            if (!ghana.network.trim()) {
              notify("error", "Enter a payment network or bank name.");
              return;
            }
            void savePartial(
              "ghana",
              { ghanaManual: { ...ghana, network: ghana.network.trim() } },
              "Ghana payment details saved."
            );
          }}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
        >
          {savingKey === "ghana" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save</span>
        </button>
      </section>

      {/* Nigeria Payment Details */}
      <section
        id="admin-settings-nigeriaManual"
        className="glass rounded-3xl border border-border/60 p-5"
      >
        <div className="flex items-center gap-2 text-neon">
          <CreditCard className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-[0.25em]">
            Nigeria Payment Details
          </h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] text-muted-foreground">
              Bank name
            </label>
            <input
              type="text"
              value={nigeria.bankName}
              onChange={(e) =>
                setNigeria({ ...nigeria, bankName: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Account name
            </label>
            <input
              type="text"
              value={nigeria.accountName}
              onChange={(e) =>
                setNigeria({ ...nigeria, accountName: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Account number
            </label>
            <input
              type="text"
              value={nigeria.accountNumber}
              onChange={(e) =>
                setNigeria({ ...nigeria, accountNumber: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Conversion rate (1 GH₵ → ₦)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={nigeriaRateInput}
              onChange={(e) =>
                setNigeriaRateInput(e.target.value.replace(/[^0-9.]/g, ""))
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm tabular-nums"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={savingKey === "nigeria"}
          onClick={() => {
            const parsedRate = Number(nigeriaRateInput);
            if (
              nigeriaRateInput.trim() === "" ||
              !Number.isFinite(parsedRate) ||
              parsedRate < 1
            ) {
              notify("error", "Enter a valid conversion rate (minimum 1).");
              return;
            }
            void savePartial(
              "nigeria",
              { nigeriaManual: { ...nigeria, fallbackRate: parsedRate } },
              "Nigeria payment details saved."
            );
          }}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
        >
          {savingKey === "nigeria" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save</span>
        </button>
      </section>

      {/* Contact Admin on Telegram */}
      <section className="glass rounded-3xl border border-border/60 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-lux">
            <Send className="h-4 w-4" />
            <h3 className="text-xs font-bold uppercase tracking-[0.25em]">
              Contact Admin on Telegram
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={contactAdmin.enabled}
              onChange={(e) =>
                setContactAdmin({ ...contactAdmin, enabled: e.target.checked })
              }
            />
            <span>Enabled</span>
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] text-muted-foreground">
              Button label
            </label>
            <input
              type="text"
              value={contactAdmin.label}
              onChange={(e) =>
                setContactAdmin({ ...contactAdmin, label: e.target.value })
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Telegram link
            </label>
            <input
              type="url"
              value={contactAdmin.url}
              onChange={(e) =>
                setContactAdmin({ ...contactAdmin, url: e.target.value })
              }
              placeholder="https://t.me/yourhandle"
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={savingKey === "contact"}
          onClick={() =>
            void savePartial(
              "contact",
              { contactAdmin },
              "Telegram contact settings saved."
            )
          }
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
        >
          {savingKey === "contact" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save</span>
        </button>
      </section>

      {/* Win Ticker Settings */}
      <section className="glass rounded-3xl border border-border/60 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-lux">
            <Settings className="h-4 w-4" />
            <h3 className="text-xs font-bold uppercase tracking-[0.25em]">
              Win Ticker
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={ticker.enabled}
              onChange={(e) =>
                setTicker({ ...ticker, enabled: e.target.checked })
              }
            />
            <span>Enabled</span>
          </label>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="text-[11px] text-muted-foreground">
              Scroll duration (seconds)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={tickerSpeedInput}
              onChange={(e) =>
                setTickerSpeedInput(e.target.value.replace(/[^\d]/g, ""))
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Font size (px)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={tickerFontSizeInput}
              onChange={(e) =>
                setTickerFontSizeInput(e.target.value.replace(/[^\d]/g, ""))
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">
              Letter spacing (em)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={tickerLetterSpacingInput}
              onChange={(e) =>
                setTickerLetterSpacingInput(e.target.value.replace(/[^0-9.]/g, ""))
              }
              className="mt-1 flex h-9 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Ticker entries
          </p>
          {ticker.items.map((entry, idx) => (
            <div key={idx} className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={entry.match}
                onChange={(e) => {
                  const next = [...ticker.items];
                  next[idx] = { ...entry, match: e.target.value };
                  setTicker({ ...ticker, items: next });
                }}
                placeholder="MUN vs BAR"
                className="h-9 rounded-xl border border-input bg-surface-2/60 px-3 text-xs"
              />
              <input
                type="text"
                value={entry.currency}
                onChange={(e) => {
                  const next = [...ticker.items];
                  next[idx] = { ...entry, currency: e.target.value };
                  setTicker({ ...ticker, items: next });
                }}
                placeholder="GHS"
                className="h-9 rounded-xl border border-input bg-surface-2/60 px-3 text-xs"
              />
              <input
                type="text"
                value={entry.amount}
                onChange={(e) => {
                  const next = [...ticker.items];
                  next[idx] = { ...entry, amount: e.target.value };
                  setTicker({ ...ticker, items: next });
                }}
                placeholder="2,560.00"
                className="h-9 rounded-xl border border-input bg-surface-2/60 px-3 text-xs"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={savingKey === "ticker"}
          onClick={() => {
            const speed = Number(tickerSpeedInput);
            const fontSize = Number(tickerFontSizeInput);
            const letterSpacing = Number(tickerLetterSpacingInput);
            if (
              tickerSpeedInput.trim() === "" ||
              !Number.isFinite(speed) ||
              speed < 6 ||
              speed > 120
            ) {
              notify("error", "Enter scroll duration between 6 and 120 seconds.");
              return;
            }
            if (
              tickerFontSizeInput.trim() === "" ||
              !Number.isFinite(fontSize) ||
              fontSize < 10 ||
              fontSize > 24
            ) {
              notify("error", "Enter font size between 10 and 24 px.");
              return;
            }
            if (
              tickerLetterSpacingInput.trim() === "" ||
              !Number.isFinite(letterSpacing) ||
              letterSpacing < 0 ||
              letterSpacing > 0.5
            ) {
              notify("error", "Enter letter spacing between 0 and 0.5 em.");
              return;
            }
            void savePartial(
              "ticker",
              { winTicker: { ...ticker, speed, fontSize, letterSpacing } },
              "Win ticker saved."
            );
          }}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
        >
          {savingKey === "ticker" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save ticker</span>
        </button>
      </section>
    </div>
  );
}

// ============================================================================
// Owner-Only Super Admin Controls (ShinobiPay & Registration Fee)
// ============================================================================
export function ShinobiPayPanel({
  settings,
  token,
  onSaved,
}: {
  settings: AdminSettingsPayload["shinobiPay"];
  token: string;
  onSaved: () => Promise<void>;
}) {
  const { notify } = useApp();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [liveSecretKey, setLiveSecretKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(settings.enabled);
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shinobiPay: {
            enabled,
            ...(liveSecretKey.trim() ? { liveSecretKey } : {}),
            ...(webhookSecret.trim() ? { webhookSecret } : {}),
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save ShinobiPay.");
      setLiveSecretKey("");
      setWebhookSecret("");
      notify("success", "ShinobiPay gateway settings updated.");
      await onSaved();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Enable ShinobiPay MoMo</span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-muted-foreground">
            Live secret key
          </label>
          <span className="text-[11px] text-neon">
            {settings.hasLiveSecretKey ? "Configured" : "Not set"}
          </span>
        </div>
        <input
          type="password"
          value={liveSecretKey}
          onChange={(e) => setLiveSecretKey(e.target.value)}
          placeholder="sk_live_••••••••"
          className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
        />
        <p className="mt-1 text-[11px] text-muted-foreground">
          Saved keys are never shown again — only whether one is set.
        </p>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-muted-foreground">
            Webhook secret
          </label>
          <span className="text-[11px] text-neon">
            {settings.hasWebhookSecret ? "Configured" : "Not set"}
          </span>
        </div>
        <input
          type="password"
          value={webhookSecret}
          onChange={(e) => setWebhookSecret(e.target.value)}
          placeholder="whsec_••••••••"
          className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm"
        />
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
          Endpoint: /api/public/shinobipay-webhook
        </p>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CheckCircle2 className="h-4 w-4" />
        )}
        <span>Save</span>
      </button>
    </form>
  );
}

export function RegistrationFeePanel({
  settings,
  token,
  onSaved,
}: {
  settings: AdminSettingsPayload["registrationFee"];
  token: string;
  onSaved: () => Promise<void>;
}) {
  const { notify } = useApp();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [amountGhs, setAmountGhs] = useState(String(settings.amountGhs));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(settings.enabled);
    setAmountGhs(String(settings.amountGhs));
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          registrationFee: {
            enabled,
            amountGhs: Math.max(0, Number(amountGhs) || 0),
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save fee.");
      notify("success", "Registration fee settings updated.");
      await onSaved();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">
          Require one-time registration fee
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
      </div>
      <div>
        <label className="text-xs font-semibold text-muted-foreground">
          Fee amount (GH₵)
        </label>
        <input
          type="text"
          inputMode="numeric"
          value={amountGhs}
          onChange={(e) => setAmountGhs(e.target.value.replace(/[^\d]/g, ""))}
          className="mt-1 flex h-10 w-full rounded-xl border border-input bg-surface-2/60 px-3 text-sm tabular-nums"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-5 text-xs font-bold text-gold-foreground cursor-pointer"
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        <span>Save</span>
      </button>
    </form>
  );
}
