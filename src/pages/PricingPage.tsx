import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { PricingSection } from "../components/PricingSection";
import type { PlanPackage } from "../types/site";

export function PricingPage() {
  const { siteData, siteLoading, user, refreshSiteData } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    void refreshSiteData();
  }, [refreshSiteData]);

  const handleSelect = (plan: PlanPackage) => {
    if (!user) {
      navigate("/auth?mode=signup");
      return;
    }
    navigate(`/payment?plan=${encodeURIComponent(plan.id)}`);
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <Navbar />
      <main className="flex-1 vault-bg">
        <PricingSection
          plans={siteData.plans}
          loading={siteLoading}
          onSelect={handleSelect}
          ctaLabel="Upgrade"
        />
      </main>
      <Footer />
    </div>
  );
}
