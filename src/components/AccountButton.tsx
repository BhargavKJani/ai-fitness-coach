"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PAID_PLANS, USE_NAME, type PaidPlanId } from "@/lib/billing/config";
import { useAccount } from "./AccountProvider";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function Avatar({ src, label, size = 32 }: { src: string | null; label: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initial = (label.trim()[0] ?? "?").toUpperCase();
  return src && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element -- Google profile photo; next/image would need a remote host config
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 font-semibold text-[#0b0c16]"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {initial}
    </span>
  );
}

/**
 * Header account control: "Sign in" when signed out; when signed in, the user's photo and plan,
 * opening a profile menu with their name, email, plan, uses left and sign out.
 * Renders nothing until payments are configured.
 */
export function AccountButton() {
  const acc = useAccount();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    box.current?.addEventListener("keydown", onKey);
    const el = box.current;
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      el?.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!acc.billing) return null;

  if (!acc.account) {
    return (
      <button
        onClick={() => void acc.signIn()}
        data-testid="sign-in"
        className="rounded-xl border border-white/15 px-3 py-2 text-sm font-medium text-white/85 transition hover:bg-white/5"
      >
        Sign in<span className="hidden sm:inline">&nbsp;with Google</span>
      </button>
    );
  }

  const a = acc.account;
  const label = acc.name ?? acc.email ?? "Account";
  const planName = a.paid ? PAID_PLANS[a.plan as PaidPlanId].name : "Free plan";
  const pct = a.limit ? Math.round((a.left / a.limit) * 100) : 0;

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${label}`}
        data-testid="account-menu"
        className="flex items-center gap-2 rounded-full border border-white/15 py-1 pl-1 pr-3 text-xs font-medium text-white/85 transition hover:bg-white/5"
      >
        <Avatar src={acc.avatar} label={label} size={28} />
        <span data-testid="plan-badge" className={a.paid ? "text-amber-200" : ""}>
          {a.paid ? `★ ${PAID_PLANS[a.plan as PaidPlanId].name}` : "Free"} · {a.left} left
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#0e1020] p-4 text-left text-sm text-white shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <Avatar src={acc.avatar} label={label} size={44} />
            <div className="min-w-0">
              {acc.name && <p className="truncate font-semibold">{acc.name}</p>}
              <p className="truncate text-xs text-white/60">{acc.email}</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-white/5 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className={`font-semibold ${a.paid ? "text-amber-200" : ""}`}>{a.paid ? `★ ${planName}` : planName}</span>
              <span className="text-xs text-white/60">
                {a.left} of {a.limit} left
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-white/60">
              {a.paid && a.expiresAt ? `Active until ${fmtDate(a.expiresAt)}` : `${a.limit} free ${USE_NAME.many} to try`}
            </p>
          </div>

          <Link
            href="/pricing"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-3 block rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-3 py-2.5 text-center font-semibold text-[#0b0c16]"
          >
            {a.paid ? "Buy more time" : a.left === 0 ? "Get more from ₹9" : "See plans"}
          </Link>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void acc.signOut();
            }}
            className="mt-2 w-full rounded-xl px-3 py-2.5 text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
