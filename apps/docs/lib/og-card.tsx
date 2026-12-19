import { ImageResponse } from "next/og";

/**
 * The share card for a docs page: 1200×630, title and kicker on the brand
 * background.
 *
 * Shared by the build-time route at app/og/[...slug]/route.tsx. It was the
 * body of /api/og, which rendered on every request on Vercel; the design is
 * unchanged.
 *
 * No custom font on purpose. The system stack renders this layout fine, and a
 * card that always builds beats a prettier one that sometimes fails the build.
 */
export function ogCard(rawTitle: string, rawKicker: string): ImageResponse {
  const title = rawTitle.slice(0, 110);
  const kicker = rawKicker.slice(0, 40);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0d1117",
          padding: 72,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 16, height: 28, background: "#f2711c", borderRadius: 2 }} />
          <div style={{ fontSize: 30, color: "#e6edf3", fontWeight: 600 }}>evnx</div>
          <div style={{ fontSize: 26, color: "#8b949e" }}>docs</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 24,
              color: "#f2711c",
              textTransform: "uppercase",
              letterSpacing: 2,
              marginBottom: 20,
            }}
          >
            {kicker}
          </div>
          <div
            style={{
              fontSize: title.length > 44 ? 62 : 76,
              color: "#e6edf3",
              fontWeight: 700,
              lineHeight: 1.1,
            }}
          >
            {title}
          </div>
        </div>

        <div style={{ fontSize: 24, color: "#8b949e" }}>docs.evnx.dev</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
