/** Public site details used for SEO, social previews, robots and the sitemap. */
export const SITE = {
  name: "PulseForm",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://ai-fitness-coach-drab-six.vercel.app").replace(/\/$/, ""),
  tagline: "Your phone camera is now your coach",
  description: "AI fitness coach that counts your reps and checks your form with your camera. Squats, push-ups and curls, streaks and AI weekly plans.",
  accent: "#22d3ee",
  accent2: "#e879f9",
  background: "#030712",
  routes: ["/", "/workout", "/plan", "/meals", "/dashboard", "/pricing"],
};

/** Legal and contact pages, hosted on Bhargav's site and shared by all his apps. */
export const LEGAL_LINKS = [
  { label: "Privacy", href: "https://bhargavkjani.github.io/BhargavKJani/privacy.html" },
  { label: "Terms", href: "https://bhargavkjani.github.io/BhargavKJani/terms.html" },
  { label: "Refunds", href: "https://bhargavkjani.github.io/BhargavKJani/refund.html" },
  { label: "Contact", href: "https://bhargavkjani.github.io/BhargavKJani/contact.html" },
];
