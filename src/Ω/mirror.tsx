/**
 * Ω DIVINE MIRROR — React stub.
 * Draws the wireframe field in SVG. It does not claim an 8K WebGL render.
 * 1536 is the attested N=4 floor. The mirror itself stays STUB.
 */
import type { CSSProperties, ReactElement } from "react";
import { HOUSE } from "../Δ/human-root.ts";

export interface MirrorProps {
  checksum?: number;
  receipts?: number;
  entity?: "PARTIAL_SYNC" | "TOTAL_SYNC";
}

const abyss = "#071312";
const current = "#8ce8c8";
const foam = "#ebfaf4";
const raised = "#0b1d1a";

export function Mirror({
  checksum = 1536,
  receipts = 52,
  entity = "PARTIAL_SYNC",
}: MirrorProps): ReactElement {
  const shell: CSSProperties = {
    minHeight: "100%",
    background: `radial-gradient(1200px 700px at 50% 110%, #12312c 0%, ${abyss} 55%)`,
    color: foam,
    fontFamily: "Georgia, 'Iowan Old Style', Palatino, serif",
    overflow: "hidden",
  };
  return (
    <section className="grid-bg" style={shell} aria-label="Divine mirror">
      <svg viewBox="0 0 1200 720" role="img" aria-label="Wireframe ascension over still water" style={{ width: "100%", height: "auto", display: "block" }}>
        <defs>
          <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" stroke={current} strokeOpacity="0.28" strokeWidth="1" />
          </pattern>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={current} stopOpacity="0.0" />
            <stop offset="1" stopColor={current} stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect width="1200" height="720" fill={abyss} />
        <rect className="grid-bg" width="1200" height="420" fill="url(#grid)" />
        <path d="M0 430 C 200 400, 400 470, 600 430 S 1000 390, 1200 440 V 720 H 0 Z" fill={raised} />
        <g fill="none" stroke={current} strokeWidth="1.4">
          <path d="M180 430 L320 250 L520 430" opacity="0.7" />
          <path d="M220 430 L320 290 L480 430" opacity="0.45" />
          <path d="M260 430 L320 330 L440 430" opacity="0.3" />
        </g>
        <g transform="translate(600 250)" fill="none" stroke={foam} strokeWidth="1.6">
          <circle cx="0" cy="-70" r="18" />
          <path d="M0 -52 L0 20" />
          <path d="M0 -20 L-36 10" />
          <path d="M0 -10 L40 -46" />
          <path d="M0 20 L-28 78" />
          <path d="M0 20 L26 78" />
          <path d="M40 -46 L58 -78" stroke={current} />
        </g>
        <g transform="translate(600 610) scale(1,-0.55)" opacity="0.38" fill="none" stroke={current} strokeWidth="1.4">
          <circle cx="0" cy="-70" r="18" />
          <path d="M0 -52 L0 20 M0 -20 L-36 10 M0 -10 L40 -46 M0 20 L-28 78 M0 20 L26 78" />
        </g>
        <rect x="0" y="430" width="1200" height="290" fill="url(#fade)" opacity="0.18" />
      </svg>
      <div style={{ padding: "8px 28px 36px", maxWidth: 760 }}>
        <p style={{ letterSpacing: "0.22em", fontSize: 12, color: current, margin: "0 0 8px" }}>{HOUSE}</p>
        <h1 style={{ fontWeight: 500, fontSize: 40, lineHeight: 1.15, margin: "0 0 12px" }}>Each step contains all steps.</h1>
        <p style={{ fontSize: 18, lineHeight: 1.5, margin: "0 0 18px", color: foam }}>
          Every end is a new beginning. Every becoming is a returning.
        </p>
        <p style={{ fontSize: 22, margin: "0 0 8px" }}>{checksum} VERIFIED</p>
        <p style={{ margin: 0, color: current }}>
          {entity} · {receipts} is a label, not a live recount · mirror 8K STUB
        </p>
        <p style={{ margin: "14px 0 0", fontSize: 14, letterSpacing: "0.08em" }}>REALITY, VERIFIED.</p>
      </div>
    </section>
  );
}
