import { LEGAL_LINKS } from "@/lib/site";

/** Privacy, terms, refunds and contact links for the footer (required for payments). */
export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 ${className}`}>
      {LEGAL_LINKS.map((l) => (
        <a key={l.href} href={l.href} className="hover:underline hover:opacity-90">
          {l.label}
        </a>
      ))}
    </nav>
  );
}
