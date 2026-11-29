"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Account } from "@/lib/billing/handlers";
import { supabaseBrowser } from "@/lib/supabase-browser";

export interface AccountState {
  /** Server status has loaded. */
  ready: boolean;
  /** Payments are configured on the server (otherwise the app runs in free demo mode). */
  billing: boolean;
  /** Claude is available to users with an AI session. */
  ai: boolean;
  email: string | null;
  /** Name and photo from the user's Google account. */
  name: string | null;
  avatar: string | null;
  account: Account | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Fresh access token for API calls, or "" when signed out. */
  token: () => Promise<string>;
}

const Ctx = createContext<AccountState | null>(null);

export function useAccount(): AccountState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAccount must be used inside <AccountProvider>");
  return v;
}

/** Remove sign-in codes or tokens from the address bar once Supabase has read them. */
function stripAuthParams() {
  const u = new URL(window.location.href);
  const dirtyHash = /access_token|refresh_token|provider_token|error_description/.test(u.hash);
  const dirtyQuery = u.searchParams.has("code") || u.searchParams.has("error_description");
  if (!dirtyHash && !dirtyQuery) return;
  u.searchParams.delete("code");
  u.searchParams.delete("error");
  u.searchParams.delete("error_code");
  u.searchParams.delete("error_description");
  if (dirtyHash) u.hash = "";
  window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [billing, setBilling] = useState(false);
  const [ai, setAi] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);

  const token = useCallback(async () => {
    const sb = supabaseBrowser();
    if (!sb) return "";
    const { data } = await sb.auth.getSession();
    return data.session?.access_token ?? "";
  }, []);

  const refresh = useCallback(async () => {
    const sb = supabaseBrowser();
    const { data } = sb ? await sb.auth.getSession() : { data: { session: null } };
    const session = data.session;
    const t = session?.access_token ?? "";
    if (!t) {
      setEmail(null);
      setName(null);
      setAvatar(null);
      setAccount(null);
      return;
    }
    const meta = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    setName(str(meta.full_name) ?? str(meta.name));
    setAvatar(str(meta.avatar_url) ?? str(meta.picture));
    setEmail(session?.user.email ?? null);
    try {
      const res = await fetch("/api/billing/me", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { email: string | null; account: Account };
      setEmail(body.email);
      setAccount(body.account);
    } catch {
      setAccount(null);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/status")
      .then((r) => r.json())
      .then((s: { ai?: boolean; billing?: boolean }) => {
        if (!alive) return;
        setBilling(!!s.billing && !!supabaseBrowser());
        setAi(!!s.ai);
      })
      .catch((e) => console.error("[account] status failed:", e))
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!billing || !sb) return;
    // Fires INITIAL_SESSION straight away, then on every sign-in, sign-out and token refresh.
    const { data } = sb.auth.onAuthStateChange(() => {
      stripAuthParams();
      void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [billing, refresh]);

  const signIn = useCallback(async () => {
    const sb = supabaseBrowser();
    if (!sb) return;
    // Come back to this page without any old sign-in parameters or hash.
    await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + window.location.pathname } });
  }, []);

  const signOut = useCallback(async () => {
    await supabaseBrowser()?.auth.signOut();
    setEmail(null);
    setName(null);
    setAvatar(null);
    setAccount(null);
  }, []);

  const value = useMemo(
    () => ({ ready, billing, ai, email, name, avatar, account, signIn, signOut, refresh, token }),
    [ready, billing, ai, email, name, avatar, account, signIn, signOut, refresh, token],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
