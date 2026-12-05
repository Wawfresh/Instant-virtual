import { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import { ConstellationCanvas } from "./components/ConstellationCanvas";
import { PaymentConfirmedModal } from "./components/PaymentConfirmedModal";
import { Toaster } from "./components/Toaster";
import { HomePage } from "./pages/HomePage";
import { PricingPage } from "./pages/PricingPage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { AnalysisPage } from "./pages/AnalysisPage";
import { PaymentPage } from "./pages/PaymentPage";
import { PaymentCallbackPage } from "./pages/PaymentCallbackPage";
import { AdminPage } from "./pages/AdminPage";
import { SuperAdminPage } from "./pages/SuperAdminPage";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ScrollToTop />
        <ConstellationCanvas />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/analysis" element={<AnalysisPage />} />
          <Route path="/payment" element={<PaymentPage />} />
          <Route path="/payment-callback" element={<PaymentCallbackPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/login" element={<AdminPage />} />
          <Route path="/super-admin" element={<SuperAdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <PaymentConfirmedModal />
        <Toaster />
      </AppProvider>
    </BrowserRouter>
  );
}
