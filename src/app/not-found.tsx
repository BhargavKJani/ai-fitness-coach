import Link from "next/link";
import { SITE } from "@/lib/site";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-sm font-semibold" style={{ color: SITE.accent }}>404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">Page not found</h1>
      <p className="mt-4 text-base text-white/60">This page doesn&apos;t exist or has moved. Let&apos;s get you back on track.</p>
      <Link
        href="/"
        className="mt-8 rounded-xl px-5 py-3 text-sm font-semibold text-[#0b0c16]"
        style={{ backgroundImage: `linear-gradient(135deg, ${SITE.accent}, ${SITE.accent2})` }}
      >
        Back to {SITE.name}
      </Link>
    </main>
  );
}
