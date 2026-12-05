import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, Menu, Moon, Send, Sun, X, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";

export function ContactAdminButton({
  className = "",
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md";
}) {
  const { siteData } = useApp();
  if (!siteData.contactAdmin.enabled) return null;

  const rawUrl = siteData.contactAdmin.url?.trim() ?? "";
  const href =
    !rawUrl || rawUrl === "https://t.me/"
      ? "https://t.me/stanleyvirtual"
      : rawUrl;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex max-w-full items-center justify-center gap-2 rounded-full border border-destructive/60 bg-destructive px-4 font-extrabold uppercase tracking-wider text-destructive-foreground smooth hover:brightness-110 [box-shadow:0_0_14px_-2px_color-mix(in_oklab,var(--destructive)_75%,transparent)] text-center sm:whitespace-nowrap shrink-0 ${
        size === "sm" ? "py-1.5 text-[10px]" : "py-2 text-xs"
      } ${className}`}
    >
      <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate sm:overflow-visible">
        {siteData.contactAdmin.label || "Contact Admin on Telegram"}
      </span>
    </a>
  );
}

export function Navbar() {
  const { user, isAdmin, isOwner, theme, toggleTheme } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === "/";
  const isDark = theme === "dark";

  const navLinks = [
    { to: "/", label: "Home" },
    { to: "/pricing", label: "Pricing" },
  ];

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-2">
          {!isHome && (
            <button
              type="button"
              aria-label="Go back"
              onClick={handleBack}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl glass text-gold smooth hover:border-gold/60 hover:text-gold-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
          )}

          <Link to="/" className="group flex min-w-0 items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[image:var(--gradient-gold)] text-gold-foreground glow-gold smooth group-hover:scale-105">
              <Zap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="display truncate text-lg tracking-widest sm:text-xl">
              INSTANT <span className="text-gradient-gold">VIRTUALS</span>
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`text-sm smooth hover:text-gold whitespace-nowrap ${
                  active ? "text-foreground font-medium" : "text-muted-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ContactAdminButton size="sm" />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Light theme" : "Dark theme"}
            className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-foreground smooth hover:border-lux/60 hover:text-lux cursor-pointer"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex h-8 items-center justify-center gap-2 rounded-lg px-3 text-xs font-medium text-foreground smooth hover:bg-secondary hover:text-gold whitespace-nowrap"
                >
                  Admin
                </Link>
              )}
              {isOwner && (
                <Link
                  to="/super-admin"
                  className="inline-flex h-8 items-center justify-center gap-2 rounded-lg px-3 text-xs font-medium text-foreground smooth hover:bg-secondary hover:text-gold whitespace-nowrap"
                >
                  Super Admin
                </Link>
              )}
              <Link
                to="/dashboard"
                className="inline-flex h-8 items-center justify-center gap-2 rounded-lg bg-[image:var(--gradient-neon)] px-3 text-xs font-semibold text-neon-foreground shadow smooth hover:-translate-y-0.5 hover:glow-neon whitespace-nowrap"
              >
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/auth?mode=login"
                className="inline-flex h-8 items-center justify-center gap-2 rounded-lg px-3 text-xs font-medium text-foreground smooth hover:bg-secondary hover:text-gold whitespace-nowrap"
              >
                Login
              </Link>
              <Link
                to="/auth?mode=signup"
                className="inline-flex h-8 items-center justify-center gap-2 rounded-lg bg-[image:var(--gradient-gold)] px-3 text-xs font-semibold text-gold-foreground shadow smooth hover:-translate-y-0.5 hover:glow-gold whitespace-nowrap"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Light theme" : "Dark theme"}
            className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-foreground smooth hover:border-lux/60 hover:text-lux cursor-pointer"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="grid h-10 w-10 place-items-center rounded-lg glass cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-border/60 bg-background/95 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="text-sm text-muted-foreground hover:text-gold"
              >
                {item.label}
              </Link>
            ))}

            {user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input px-3 text-xs font-medium hover:border-gold hover:text-gold"
                  >
                    Admin
                  </Link>
                )}
                {isOwner && (
                  <Link
                    to="/super-admin"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input px-3 text-xs font-medium hover:border-gold hover:text-gold"
                  >
                    Super Admin
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[image:var(--gradient-neon)] px-3 text-xs font-semibold text-neon-foreground shadow"
                >
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-input px-3 text-xs font-medium hover:border-gold hover:text-gold"
                >
                  Login
                </Link>
                <Link
                  to="/auth?mode=signup"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[image:var(--gradient-gold)] px-3 text-xs font-semibold text-gold-foreground shadow"
                >
                  Get Started
                </Link>
              </>
            )}

            <ContactAdminButton className="justify-center" />
          </div>
        </div>
      )}
    </header>
  );
}
