import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview card shown when a link to the app is shared on WhatsApp, LinkedIn or X. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 72, background: SITE.background, color: "#f4f4f8", fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: `linear-gradient(135deg, ${SITE.accent}, ${SITE.accent2})` }} />
          <div style={{ fontSize: 40, fontWeight: 700 }}>{SITE.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{SITE.tagline}</div>
          <div style={{ fontSize: 30, color: "#b9bccc", lineHeight: 1.35 }}>{SITE.description}</div>
        </div>
        <div style={{ display: "flex", height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${SITE.accent}, ${SITE.accent2})` }} />
      </div>
    ),
    size,
  );
}
