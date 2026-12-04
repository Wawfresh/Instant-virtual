import { Link } from "react-router-dom";
import { Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import { ContactAdminButton } from "./Navbar";

export function Footer() {
  const { user } = useApp();

  return (
    <footer className="border-t border-border/60 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center">
        <span className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[image:var(--gradient-gold)] text-gold-foreground">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="display text-lg tracking-widest">
            INSTANT VIRTUALS
          </span>
        </span>

        <p className="max-w-lg text-xs text-muted-foreground">
          All predictions are AI estimates. Play responsibly — 18+ only.
        </p>

        <ContactAdminButton />

        <div className="flex gap-4 text-xs text-muted-foreground">
          <Link to="/" className="smooth hover:text-gold">
            Home
          </Link>
          <Link to="/pricing" className="smooth hover:text-gold">
            Pricing
          </Link>
          {user ? (
            <Link to="/dashboard" className="smooth hover:text-gold">
              Dashboard
            </Link>
          ) : (
            <Link to="/auth?mode=login" className="smooth hover:text-gold">
              Login
            </Link>
          )}
        </div>

        <p className="text-[10px] text-muted-foreground">
          © {new Date().getFullYear()} Instant Virtuals. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
