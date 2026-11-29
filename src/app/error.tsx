"use client";

import { useEffect } from "react";
import { LEGAL_LINKS, SITE } from "@/lib/site";

/** Friendly fallback when a page crashes, with a retry and a way to report it. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] page error:", error);
  }, [error]);
  const contact = LEGAL_LINKS.find((l) => l.label === "Contact")?.href;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Something went wrong</h1>
      <p className="mt-4 text-base text-white/60">
        Sorry, this page hit an error. Your data is safe. Try again, and if it keeps happening, let us know.
      </p>
      {error.digest && <p className="mt-2 text-xs text-white/40">Error code: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          onClick={reset}
          className="rounded-xl px-5 py-3 text-sm font-semibold text-[#0b0c16]"
          style={{ backgroundImage: `linear-gradient(135deg, ${SITE.accent}, ${SITE.accent2})` }}
        >
          Try again
        </button>
        {contact && (
          <a href={contact} className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-white/80 hover:bg-white/5">
            Report a problem
          </a>
        )}
      </div>
    </main>
  );
}
