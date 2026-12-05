import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type {
  AnalysisRecord,
  MePayload,
  PaymentRecord,
  PublicSiteData,
  UserNotification,
  UserProfile,
} from "../types/site";

export interface ToastItem {
  id: string;
  tone: "success" | "error" | "info";
  message: string;
}

const DEFAULT_SITE_DATA: PublicSiteData = {
  plans: [
    {
      id: "4fa650d1-4924-45ee-ac9d-f3250b840a06",
      name: "Gold",
      price: 300,
      credits: 3,
      features: [
        "3 instant AI slip analyses",
        "Top 2 high-confidence fixture picks per upload",
        "SportyBet Instant Football OCR engine",
      ],
      active: true,
      is_popular: false,
      sort_order: 1,
    },
    {
      id: "2151b651-27e6-443b-bf36-8db5933128d7",
      name: "Platinum",
      price: 500,
      credits: 5,
      features: [
        "5 instant AI slip analyses",
        "Priority multimodal fixture extraction",
        "Top 2 picks with odds & rationale",
      ],
      active: true,
      is_popular: true,
      sort_order: 2,
    },
    {
      id: "76dcc6b4-c9a6-4870-b66f-90ab2bdddc7f",
      name: "Diamond",
      price: 1000,
      credits: 10,
      features: [
        "10 instant AI slip analyses",
        "Best value per Diamond credit",
        "Full dashboard history & top 2 picks",
      ],
      active: true,
      is_popular: false,
      sort_order: 3,
    },
  ],
  winTicker: {
    enabled: true,
    items: [
      { match: "MUN vs BAR", status: "Won", currency: "GHS", amount: "2,560.00" },
      { match: "PSG vs INT", status: "Won", currency: "GHS", amount: "1,850.00" },
      { match: "LIV vs CHE", status: "Won", currency: "GHS", amount: "2,100.00" },
    ],
    teamColor: "#FFFFFF",
    moneyColor: "#FFD400",
    statusColor: "#FFE9E9",
    bgFrom: "#C1121F",
    bgTo: "#8B0A14",
    glowColor: "#FF2A38",
    uppercase: true,
    italic: false,
    bold: true,
    fontSize: 12,
    letterSpacing: 0.18,
    speed: 22,
  },
  contactAdmin: {
    label: "Contact Admin on Telegram",
    url: "https://t.me/stanleyvirtual",
    enabled: true,
  },
  ghanaManual: {
    network: "MTN",
    ctaLabel: "Pay via Mobile Money (Ghana)",
    accountName: "Instant Virtuals Hub",
    accountNumber: "024 000 0000",
    instructions:
      "Send the exact GH₵ amount to the MoMo number above and submit your sender name and screenshot.",
  },
  nigeriaManual: {
    ctaLabel: "Pay via Bank Transfer (Nigeria)",
    bankName: "OPay / Access Bank",
    accountName: "Instant Virtuals Hub",
    accountNumber: "0123456789",
    fallbackRate: 105,
    instructions:
      "Transfer the exact NGN equivalent and submit your sender name for quick admin confirmation.",
  },
  images: {
    emblem: "/assets/instant-football-emblem.png",
    heroPreview: "/assets/hero-preview.png",
    phoneMockup2: "/assets/phone-mockup-2.png",
  },
};

const THEME_KEY = "iv-theme";

interface AppContextValue {
  siteData: PublicSiteData;
  siteLoading: boolean;
  theme: "dark" | "light";
  toggleTheme: () => void;
  token: string | null;
  user: UserProfile | null;
  isAdmin: boolean;
  isOwner: boolean;
  analyses: AnalysisRecord[];
  payments: PaymentRecord[];
  notifications: UserNotification[];
  authLoading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  signup: (email: string, password: string, fullName: string) => Promise<void>;
  establishSession: (token: string, user: UserProfile) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: (silent?: boolean) => Promise<void>;
  refreshSiteData: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  acknowledgePaymentConfirmation: (paymentId: string) => Promise<void>;
  updateCreditsLocally: (credits: number) => void;
  notify: (tone: ToastItem["tone"], message: string) => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyThemeToDocument(theme: "dark" | "light") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("light", theme === "light");
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [siteData, setSiteData] = useState<PublicSiteData>(DEFAULT_SITE_DATA);
  const [siteLoading, setSiteLoading] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  // Session Bearer token kept strictly in JS memory
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [authLoading, setAuthLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (tone: ToastItem["tone"], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
    setTheme(saved);
    applyThemeToDocument(saved);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const refreshSiteData = useCallback(async () => {
    try {
      const res = await fetch("/api/public/site", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as PublicSiteData;
      setSiteData(data);
    } catch {
      // Keep current site data if offline
    }
  }, []);

  // Fetch public catalog from server
  useEffect(() => {
    let active = true;
    fetch("/api/public/site", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed"))))
      .then((data: PublicSiteData) => {
        if (!active) return;
        setSiteData(data);
      })
      .catch(() => {
        // Keep initial defaults if offline
      })
      .finally(() => {
        if (active) setSiteLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchMeWithToken = useCallback(async (authToken: string, silent = false) => {
    if (!silent) setAuthLoading(true);
    try {
      const res = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setToken(null);
        setUser(null);
        setAnalyses([]);
        setPayments([]);
        setNotifications([]);
        return;
      }
      const data = (await res.json()) as MePayload;
      setUser(data.user);
      setAnalyses(data.analyses);
      setPayments(data.payments);
      setNotifications(data.notifications);
    } finally {
      if (!silent) setAuthLoading(false);
    }
  }, []);

  const refreshMe = useCallback(
    async (silent = false) => {
      if (!token) return;
      await fetchMeWithToken(token, silent);
    },
    [token, fetchMeWithToken]
  );

  const hasPendingPayments = useMemo(
    () => payments.some((p) => p.status === "pending"),
    [payments]
  );

  useEffect(() => {
    if (!token || !hasPendingPayments) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchMeWithToken(token, true);
      }
    }, 6000);
    return () => {
      window.clearInterval(id);
    };
  }, [token, hasPendingPayments, fetchMeWithToken]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error ?? "Could not sign in.");
      }
      setToken(data.token);
      setUser(data.user);
      await fetchMeWithToken(data.token);
      return data.user;
    },
    [fetchMeWithToken]
  );

  const signup = useCallback(
    async (email: string, password: string, fullName: string) => {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, fullName }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error ?? "Could not create account.");
      }
      setToken(data.token);
      setUser(data.user);
      await fetchMeWithToken(data.token);
    },
    [fetchMeWithToken]
  );

  const signOut = useCallback(async () => {
    if (token) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
    setUser(null);
    setAnalyses([]);
    setPayments([]);
    setNotifications([]);
  }, [token]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!token) return;
    await fetch("/api/notifications/read-all", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, [token]);

  const acknowledgePaymentConfirmation = useCallback(
    async (paymentId: string) => {
      setPayments((prev) =>
        prev.map((p) =>
          p.id === paymentId ? { ...p, confirmation_seen: true } : p
        )
      );
      if (!token) return;
      await fetch(`/api/payments/${encodeURIComponent(paymentId)}/acknowledge`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    },
    [token]
  );

  const updateCreditsLocally = useCallback((credits: number) => {
    setUser((prev) => (prev ? { ...prev, credits } : prev));
  }, []);

  const establishSession = useCallback(
    async (authToken: string, profile: UserProfile) => {
      setToken(authToken);
      setUser(profile);
      await fetchMeWithToken(authToken);
    },
    [fetchMeWithToken]
  );

  const isAdmin = user?.role === "admin" || user?.role === "owner";
  const isOwner = user?.role === "owner";

  const value = useMemo<AppContextValue>(
    () => ({
      siteData,
      siteLoading,
      theme,
      toggleTheme,
      token,
      user,
      isAdmin,
      isOwner,
      analyses,
      payments,
      notifications,
      authLoading,
      login,
      signup,
      establishSession,
      signOut,
      refreshMe,
      refreshSiteData,
      markAllNotificationsRead,
      acknowledgePaymentConfirmation,
      updateCreditsLocally,
      notify,
      toasts,
      dismissToast,
    }),
    [
      siteData,
      siteLoading,
      theme,
      toggleTheme,
      token,
      user,
      isAdmin,
      isOwner,
      analyses,
      payments,
      notifications,
      authLoading,
      login,
      signup,
      establishSession,
      signOut,
      refreshMe,
      refreshSiteData,
      markAllNotificationsRead,
      acknowledgePaymentConfirmation,
      updateCreditsLocally,
      notify,
      toasts,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
