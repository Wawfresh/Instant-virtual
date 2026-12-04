import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2, ShieldCheck, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import type { UserProfile } from "../types/site";

type AuthMode = "login" | "signup" | "reset" | "admin-setup";

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, signup, establishSession, user, notify } = useApp();

  const rawMode = searchParams.get("mode");
  const mode: AuthMode =
    rawMode === "signup" || rawMode === "reset" || rawMode === "admin-setup"
      ? rawMode
      : "login";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canClaimOwner, setCanClaimOwner] = useState(false);
  const [suggestedAdminEmail, setSuggestedAdminEmail] = useState(
    "admin@instantvirtualpredictor.com"
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/bootstrap-status")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ownerClaimed?: boolean;
            envConfigured?: boolean;
            suggestedEmail?: string;
          } | null
        ) => {
          if (!active || !data) return;
          setCanClaimOwner(!data.ownerClaimed && !data.envConfigured);
          if (data.suggestedEmail) {
            setSuggestedAdminEmail(data.suggestedEmail);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      const target =
        user.role === "admin" || user.role === "owner"
          ? "/admin"
          : "/dashboard";
      navigate(target, { replace: true });
    }
  }, [user, navigate]);

  const switchMode = (next: AuthMode) => {
    setError(null);
    if (next === "admin-setup") {
      if (!email) setEmail(suggestedAdminEmail);
      if (!fullName) setFullName("Site Owner");
    }
    setSearchParams({ mode: next });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "reset") {
      notify(
        "info",
        "Forgot your password? Contact an admin on Telegram — they can reset it for you."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "admin-setup") {
        const res = await fetch("/api/admin/bootstrap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            fullName: fullName || "Site Owner",
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: UserProfile;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error ?? "Could not set up owner admin.");
        }
        await establishSession(data.token, data.user);
        setCanClaimOwner(false);
        notify("success", "Owner admin account claimed. Welcome to Admin Console.");
        navigate("/admin", { replace: true });
      } else if (mode === "signup") {
        await signup(email, password, fullName);
        notify("success", "Account created. Welcome to the vault.");
        navigate("/dashboard", { replace: true });
      } else {
        const signedIn = await login(email, password);
        const isAdminRole =
          signedIn.role === "admin" || signedIn.role === "owner";
        notify(
          "success",
          isAdminRole ? "Welcome back, Admin." : "Welcome back."
        );
        navigate(isAdminRole ? "/admin" : "/dashboard", { replace: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      notify("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center vault-bg px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[image:var(--gradient-gold)] text-gold-foreground glow-gold">
            <Zap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="display text-2xl tracking-widest">
            INSTANT <span className="text-gradient-gold">VIRTUALS</span>
          </span>
        </Link>

        <div className="glass rounded-3xl p-6 sm:p-8">
          <h1 className="display text-3xl">
            {mode === "signup"
              ? "CREATE ACCOUNT"
              : mode === "reset"
              ? "RESET PASSWORD"
              : mode === "admin-setup"
              ? "ADMIN OWNER SETUP"
              : "WELCOME BACK"}
          </h1>
          {mode !== "login" && (
            <p className="mt-1 text-xs text-muted-foreground">
              {mode === "signup"
                ? "Create your account to start breaking the vault."
                : mode === "reset"
                ? "No email reset here — an admin resets your password. Contact admin on Telegram."
                : "Set your one-time Owner Admin email and password. After setup, sign in normally using this same login page."}
            </p>
          )}

          {mode === "signup" && (
            <div className="mt-4 rounded-2xl border border-gold/60 bg-gold/10 p-4 text-xs">
              <p className="font-bold text-gold">
                3 Free Starter Diamonds Included
              </p>
              <p className="mt-1 text-muted-foreground">
                New accounts activate immediately with 3 starter Diamonds so you
                can test live AI slip analysis right away.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-destructive/60 bg-destructive/10 px-4 py-3 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {(mode === "signup" || mode === "admin-setup") && (
              <div className="space-y-1.5">
                <label
                  htmlFor="name"
                  className="text-sm font-medium leading-none"
                >
                  {mode === "admin-setup" ? "Owner name" : "Full name"}
                </label>
                <input
                  id="name"
                  type="text"
                  value={fullName}
                  maxLength={100}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    mode === "admin-setup" ? "Site Owner" : "Kwame Mensah"
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium leading-none"
              >
                {mode === "admin-setup" ? "Admin email" : "Email"}
              </label>
              <input
                id="email"
                type="email"
                required
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === "admin-setup"
                    ? "admin@instantvirtualpredictor.com"
                    : "you@example.com"
                }
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
              />
            </div>

            {mode !== "reset" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="text-sm font-medium leading-none"
                >
                  {mode === "admin-setup" ? "Owner password (8+ chars)" : "Password"}
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "admin-setup" ? 8 : 6}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 pr-10 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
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
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[image:var(--gradient-gold)] px-8 text-base font-semibold text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                  ? "How to reset"
                  : mode === "admin-setup"
                  ? "Claim Owner & Enter Admin"
                  : "Login"}
              </span>
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-xs text-muted-foreground">
            {mode !== "reset" && mode !== "admin-setup" && (
              <button
                type="button"
                onClick={() => switchMode("reset")}
                className="smooth hover:text-gold cursor-pointer"
              >
                Forgot your password?
              </button>
            )}
            <p>
              {mode === "signup" || mode === "admin-setup"
                ? "Already have an account?"
                : "New here?"}{" "}
              <button
                type="button"
                onClick={() =>
                  switchMode(
                    mode === "signup" || mode === "admin-setup"
                      ? "login"
                      : "signup"
                  )
                }
                className="font-semibold text-neon smooth hover:underline cursor-pointer"
              >
                {mode === "signup" || mode === "admin-setup"
                  ? "Login"
                  : "Create one"}
              </button>
            </p>
            {canClaimOwner && mode === "login" && (
              <p className="pt-2">
                <button
                  type="button"
                  onClick={() => switchMode("admin-setup")}
                  className="inline-flex items-center gap-1.5 font-semibold text-lux smooth hover:underline cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>First-time owner? Set up Admin access</span>
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
