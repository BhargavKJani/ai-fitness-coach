"use client";

import { useState } from "react";
import {
  APP_NAME, PAID_PLANS, PLAN_FEATURES as FEATURES, PRICING_COPY as COPY, rupees, THEME, USE_NAME, type PaidPlanId,
} from "@/lib/billing/config";
import { useAccount } from "./AccountProvider";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window. Check your internet and try again."));
    document.body.appendChild(s);
  });
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const gradient = `linear-gradient(135deg, ${THEME.accent}, ${THEME.accent2})`;

/**
 * Free / Day pass / Monthly plans with Razorpay UPI checkout. With `demo`, the same plans are shown
 * for information only: payments are switched off and everything in the app is free to try.
 */
export function BillingPricing({ compact = false, demo = false, startHref = "/" }: { compact?: boolean; demo?: boolean; startHref?: string }) {
  const acc = useAccount();
  const [busy, setBusy] = useState<PaidPlanId | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);

  const buy = async (planId: PaidPlanId) => {
    setMsg(null);
    if (!acc.account) {
      await acc.signIn();
      return;
    }
    setBusy(planId);
    try {
      const res = await fetch("/api/billing/order", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await acc.token()}` },
        body: JSON.stringify({ plan: planId }),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(order.error ?? "Could not start the payment");
      await loadCheckout();
      const plan = PAID_PLANS[planId];

      const rzp = new window.Razorpay!({
        key: order.keyId,
        amount: order.amount,
        currency: "INR",
        order_id: order.orderId,
        name: APP_NAME,
        description: `${plan.name} · ${plan.durationLabel}`,
        prefill: { email: order.email ?? acc.email ?? "" },
        theme: { color: THEME.accent2 },
        // UPI first (GPay, PhonePe, Paytm, any UPI app). Other methods stay available below it, because
        // a UPI-only checkout shows "No appropriate payment method found" on computers: UPI apps open
        // only on phones, typed UPI IDs are retired, and UPI QR must be switched on for the account.
        config: {
          display: {
            blocks: { upi: { name: "Pay with UPI", instruments: [{ method: "upi" }] } },
            sequence: ["block.upi"],
            preferences: { show_default_blocks: true },
          },
        },
        handler: async (r: RazorpayResponse) => {
          setMsg({ kind: "info", text: "Payment received. Switching your plan on…" });
          try {
            const v = await fetch("/api/billing/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${await acc.token()}` },
              body: JSON.stringify(r),
            });
            const body = await v.json();
            if (!v.ok) throw new Error(body.error);
            await acc.refresh();
            setMsg({ kind: "ok", text: `${plan.name} is active until ${fmtDate(body.account.expiresAt)}. Enjoy!` });
          } catch {
            // The Razorpay webhook activates the plan even if this call fails.
            setMsg({ kind: "info", text: "Payment received. Your plan will switch on within a minute; refresh this page if it doesn't." });
            setTimeout(() => void acc.refresh(), 15000);
          }
        },
        modal: { ondismiss: () => setMsg({ kind: "info", text: "Payment cancelled. No money was taken." }) },
      });
      rzp.on("payment.failed", () =>
        setMsg({ kind: "err", text: "The payment failed. If money left your account, UPI returns it automatically, usually within a few days." }),
      );
      rzp.open();
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const current = acc.account;
  const cards: { id: "free" | PaidPlanId; name: string; price: string; per: string; sub: string; highlight?: boolean }[] = [
    { id: "free", name: "Free", price: "₹0", per: "", sub: COPY.free },
    { id: "day", name: PAID_PLANS.day.name, price: rupees(PAID_PLANS.day.amount), per: `/ ${PAID_PLANS.day.durationLabel}`, sub: COPY.day },
    { id: "month", name: PAID_PLANS.month.name, price: rupees(PAID_PLANS.month.amount), per: `/ ${PAID_PLANS.month.durationLabel}`, sub: COPY.month, highlight: true },
  ];

  return (
    <div className={compact ? "" : "mx-auto max-w-6xl px-5 py-16"}>
      {!compact && (
        <div className="mb-10 text-center">
          <p className="mx-auto mb-4 inline-flex rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70">{COPY.chip}</p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold sm:text-5xl">
            {COPY.title}{" "}
            <span style={{ backgroundImage: gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{COPY.titleAccent}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-white/60">{COPY.sub}</p>
        </div>
      )}

      {demo && (
        <div className="mx-auto mb-8 max-w-2xl rounded-2xl border border-amber-300/30 bg-amber-300/10 p-4 text-center text-sm text-amber-100" data-testid="demo-banner">
          <b>Demo mode.</b> Payments are switched off and everything is free to try, with quick built-in AI answers. Paid plans with Claude are coming soon.
        </div>
      )}

      {!demo && current && (
        <p className="mb-6 text-center text-sm text-white/60" data-testid="current-plan">
          {current.paid
            ? `You're on the ${PAID_PLANS[current.plan as PaidPlanId].name} until ${fmtDate(current.expiresAt!)} · ${current.left} of ${current.limit} ${USE_NAME.many} left`
            : `Free plan · ${current.left} of ${current.limit} ${USE_NAME.many} left`}
        </p>
      )}

      {msg && (
        <div
          role="status"
          className={`mx-auto mb-6 max-w-2xl rounded-xl border p-4 text-center text-sm ${
            msg.kind === "ok" ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              : msg.kind === "err" ? "border-pink-400/40 bg-pink-500/10 text-pink-200"
                : "border-cyan-400/30 bg-cyan-500/10 text-cyan-100"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {cards.map((c) => {
          const active = current?.plan === c.id;
          return (
            <div
              key={c.id}
              data-testid={`plan-${c.id}`}
              className="rounded-3xl p-px"
              style={{ background: c.highlight ? gradient : "rgba(255,255,255,0.10)" }}
            >
              <div className="flex h-full flex-col rounded-3xl bg-[#0b0c16]/95 p-8 text-left text-white backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{c.name}</h3>
                  {c.highlight && <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs text-amber-200">Best value</span>}
                </div>
                <p className="mt-1 text-sm text-white/50">{c.sub}</p>
                <p className="mt-6 font-[family-name:var(--font-display)] text-5xl font-bold">
                  {c.price}
                  <span className="text-lg font-normal text-white/40"> {c.per}</span>
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-sm text-white/75">
                  {FEATURES[c.id].map((f) => (
                    <li key={f} className="flex gap-2"><span style={{ color: THEME.accent }}>✓</span>{f}</li>
                  ))}
                </ul>
                {demo ? (
                  c.id === "free" ? (
                    <a
                      href={startHref}
                      className="mt-8 block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold"
                      style={{ backgroundImage: gradient, color: "#0b0c16" }}
                      data-testid="demo-start"
                    >
                      Try it free
                    </a>
                  ) : (
                    <button className="mt-8 w-full cursor-not-allowed rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white/50" disabled data-testid={`buy-${c.id}`}>
                      Coming soon
                    </button>
                  )
                ) : c.id === "free" ? (
                  <button
                    className="mt-8 w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/5 disabled:opacity-50"
                    disabled={!!current}
                    onClick={() => void acc.signIn()}
                  >
                    {current ? (active ? "Current plan" : "Included") : "Sign in with Google"}
                  </button>
                ) : (
                  <button
                    className="mt-8 w-full rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-60"
                    style={c.highlight ? { backgroundImage: gradient, color: "#0b0c16" } : { border: "1px solid rgba(255,255,255,0.2)" }}
                    disabled={busy !== null}
                    onClick={() => void buy(c.id as PaidPlanId)}
                    data-testid={`buy-${c.id}`}
                  >
                    {busy === c.id ? "Opening payment…" : !current ? `Sign in to buy · ${c.price}` : active ? `Add another · ${c.price}` : `Pay ${c.price}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-xs text-white/40">
        {demo ? "When paid plans open: " : ""}Secure UPI payments by Razorpay. Plans don&apos;t renew automatically. Buying the same plan again while it&apos;s active adds more time and resets your {USE_NAME.many}.
        Questions? Email er.janibhargavk@gmail.com.
      </p>
    </div>
  );
}
