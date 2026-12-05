export interface PlanPackage {
  id: string;
  name: string;
  price: number;
  credits: number;
  features: string[];
  active: boolean;
  is_popular: boolean;
  sort_order: number;
}

export interface WinTickerItem {
  match: string;
  status: string;
  currency: string;
  amount: string;
}

export interface WinTickerConfig {
  enabled: boolean;
  items: WinTickerItem[];
  teamColor: string;
  moneyColor: string;
  statusColor: string;
  bgFrom: string;
  bgTo: string;
  glowColor: string;
  uppercase: boolean;
  italic: boolean;
  bold: boolean;
  fontSize: number;
  letterSpacing: number;
  speed: number;
}

export interface PublicSiteData {
  plans: PlanPackage[];
  winTicker: WinTickerConfig;
  contactAdmin: {
    label: string;
    url: string;
    enabled: boolean;
  };
  ghanaManual?: GhanaManualSettings;
  nigeriaManual?: NigeriaManualSettings;
  images: {
    emblem: string;
    heroPreview: string;
    phoneMockup2: string;
  };
}

export type UserRole = "member" | "admin" | "owner";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  credits: number;
  is_verified: boolean;
  is_active: boolean;
  is_suspended: boolean;
  created_at: string;
  last_active_at?: string;
}

export interface SlipPick {
  fixture: string;
  market: string;
  prediction: string;
  odds: string;
  confidence: number;
  reason: string;
}

export interface SlipAnalysisResult {
  enough_games: boolean;
  confidence: number;
  picks: SlipPick[];
}

export interface AnalysisRecord {
  id: string;
  created_at: string;
  confidence: number;
  result: SlipAnalysisResult;
}

export interface PaymentRecord {
  id: string;
  tx_ref: string;
  kind: string;
  amount: number;
  currency: string;
  status: "approved" | "pending" | "rejected";
  created_at: string;
  sender_name?: string | null;
  credits_requested?: number;
  provider?: string;
  admin_note?: string | null;
  screenshot_url?: string | null;
  confirmation_seen?: boolean;
}

export interface UserNotification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

export interface MePayload {
  user: UserProfile;
  analyses: AnalysisRecord[];
  payments: PaymentRecord[];
  notifications: UserNotification[];
}

export interface AdminPaymentRecord extends PaymentRecord {
  userId: string;
  user_email?: string;
  flw_tx_id?: string | null;
}

export interface GhanaManualSettings {
  network: "MTN" | "Telecel";
  ctaLabel: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
}

export interface NigeriaManualSettings {
  ctaLabel: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  fallbackRate: number;
  instructions: string;
}

export interface ShinobiPaySettings {
  enabled: boolean;
  hasLiveSecretKey: boolean;
  hasWebhookSecret: boolean;
}

export interface RegistrationFeeSettings {
  enabled: boolean;
  amountGhs: number;
}

export interface AdminSettingsPayload {
  plans: PlanPackage[];
  winTicker: WinTickerConfig;
  contactAdmin: {
    label: string;
    url: string;
    enabled: boolean;
  };
  ghanaManual: GhanaManualSettings;
  nigeriaManual: NigeriaManualSettings;
  shinobiPay: ShinobiPaySettings;
  registrationFee: RegistrationFeeSettings;
}

export interface AdminOverviewPayload {
  users: UserProfile[];
  payments: AdminPaymentRecord[];
  settings: AdminSettingsPayload;
}
