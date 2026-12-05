import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";

type AuthMode = "login" | "signup" | "reset";

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, signup, user, notify } = useApp();

  const rawMode = searchParams.get("mode");
  const mode: AuthMode =
    rawMode === "signup" || rawMode === "reset" ? rawMode : "login";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      if (mode === "signup") {
        await signup(email, password, fullName);
        notify("success", "Account created. Welcome to the vault.");
        navigate("/dashboard", { replace: true });
      } else {
        const signedIn = await login(email, password);
        const isAdminRole =
          signedIn.role === "admin" || signedIn.role === "owner";
        notify("success", "Welcome back.");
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
              : "WELCOME BACK"}
          </h1>
          {mode !== "login" && (
            <p className="mt-1 text-xs text-muted-foreground">
              {mode === "signup"
                ? "Create your account to start breaking the vault."
                : "No email reset here — an admin resets your password. Contact admin on Telegram."}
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
            {mode === "signup" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="name"
                  className="text-sm font-medium leading-none"
                >
                  Full name
                </label>
                <input
                  id="name"
                  type="text"
                  value={fullName}
                  maxLength={100}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Kwame Mensah"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium leading-none"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
              />
            </div>

            {mode !== "reset" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="text-sm font-medium leading-none"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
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
                  : "Login"}
              </span>
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-xs text-muted-foreground">
            {mode !== "reset" && (
              <button
                type="button"
                onClick={() => switchMode("reset")}
                className="smooth hover:text-gold cursor-pointer"
              >
                Forgot your password?
              </button>
            )}
            <p>
              {mode === "signup" ? "Already have an account?" : "New here?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
                className="font-semibold text-neon smooth hover:underline cursor-pointer"
              >
                {mode === "signup" ? "Login" : "Create one"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
