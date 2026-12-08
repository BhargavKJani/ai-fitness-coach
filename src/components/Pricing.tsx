"use client";

import { useAccount } from "./AccountProvider";
import { BillingPricing } from "./BillingPricing";

/**
 * Plans section. With payments on (APP_MODE=live + Supabase + Razorpay keys) it sells the ₹ plans;
 * in demo-only mode it shows the same plans marked "coming soon" and sends people into the free app.
 */
export function Pricing() {
  const { billing, ready } = useAccount();
  if (!ready) return <div className="min-h-[28rem]" aria-busy="true" />;
  if (billing) return <BillingPricing compact />;
  return <BillingPricing compact demo startHref="/workout" />;
}
