import { useId } from "react";

/* Procedural project icons: deterministic SVG marks generated from a seed and a base colour.
   Six families, each built from a few geometric primitives so they stay crisp at 16px. */

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rng(seed: number) { let t = seed; return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

function hexToHsl(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
const hsl = (h: number, s: number, l: number, a = 1) => `hsl(${((h % 360) + 360) % 360} ${Math.max(0, Math.min(100, s))}% ${Math.max(0, Math.min(100, l))}% / ${a})`;

export const GEN_STYLES = ["orbit", "grid", "waves", "facet", "bloom", "rings"] as const;
export type GenStyle = (typeof GEN_STYLES)[number];

export function GenIcon({ seed, color = "#1f6bff", size = 24, style }: { seed: string; color?: string; size?: number; style?: GenStyle }) {
  const h0 = hash(seed);
  const r = rng(h0);
  const st: GenStyle = style ?? GEN_STYLES[h0 % GEN_STYLES.length];
  const [H, S, L] = hexToHsl(color.length === 7 ? color : "#1f6bff");
  const sat = Math.max(S, 45);
  const c1 = hsl(H, sat, Math.min(L + 8, 62));
  const c2 = hsl(H + 28 + r() * 20, sat, 58);
  const c3 = hsl(H - 32 - r() * 20, sat, 50);
  const dark = hsl(H, sat * 0.6, 18);
  const id = `g${h0.toString(36)}${st}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const R = 32;
  let body: React.ReactNode = null;

  if (st === "orbit") {
    const a = r() * Math.PI * 2;
    body = (<>
      <circle cx={16 + Math.cos(a) * 5} cy={16 + Math.sin(a) * 5} r={11} fill={c2} opacity={0.9} />
      <circle cx={16 - Math.cos(a) * 4} cy={16 - Math.sin(a) * 4} r={7} fill="#fff" opacity={0.92} />
      <circle cx={16 - Math.cos(a) * 4} cy={16 - Math.sin(a) * 4} r={3.2} fill={dark} />
    </>);
  } else if (st === "grid") {
    const cells: React.ReactNode[] = [];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const v = r();
      if (v < 0.28) continue;
      cells.push(<rect key={`${x}${y}`} x={6 + x * 7} y={6 + y * 7} width={6} height={6} rx={v > 0.8 ? 3 : 1.6} fill={v > 0.65 ? "#fff" : v > 0.45 ? c2 : c3} opacity={v > 0.65 ? 0.95 : 0.9} />);
    }
    body = <>{cells}</>;
  } else if (st === "waves") {
    const f = 0.25 + r() * 0.25, ph = r() * 6;
    body = (<>{[0, 1, 2].map((i) => {
      const y0 = 10 + i * 6;
      let d = `M0 ${y0}`;
      for (let x = 0; x <= 32; x += 2) d += ` L${x} ${y0 + Math.sin(x * f + ph + i) * 2.6}`;
      d += " L32 32 L0 32 Z";
      return <path key={i} d={d} fill={[c2, c3, "#fff"][i]} opacity={[0.85, 0.85, 0.9][i]} />;
    })}</>);
  } else if (st === "facet") {
    const p = () => 4 + r() * 24;
    const pts = [[16, 4], [p(), 16], [28, 16], [16, 28], [4, 16]];
    body = (<>
      <polygon points={`${pts[0]} 28,16 ${pts[3]}`} fill={c2} opacity={0.95} />
      <polygon points={`${pts[0]} 4,16 ${pts[3]}`} fill={c3} opacity={0.95} />
      <polygon points={`${pts[0]} ${pts[1].join(",")} ${pts[3]}`} fill="#fff" opacity={0.55} />
    </>);
  } else if (st === "bloom") {
    body = (<>{[0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2 + r();
      return <circle key={i} cx={16 + Math.cos(a) * 6} cy={16 + Math.sin(a) * 6} r={7 + r() * 2} fill={[c2, c3, "#fff", c1][i]} opacity={0.7} style={{ mixBlendMode: "screen" }} />;
    })}<circle cx={16} cy={16} r={3} fill="#fff" /></>);
  } else {
    const off = (r() - 0.5) * 6;
    body = (<>
      <circle cx={16 + off} cy={16} r={11} fill="none" stroke="#fff" strokeWidth={2.4} opacity={0.9} />
      <circle cx={16 - off / 2} cy={16 + off / 2} r={7} fill="none" stroke={c2} strokeWidth={2.4} />
      <circle cx={16} cy={16 - off / 2} r={3} fill="#fff" />
    </>);
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${R} ${R}`} style={{ flex: "none", display: "block", borderRadius: size * 0.28 }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c3} /></linearGradient>
        <clipPath id={id + "c"}><rect width={R} height={R} rx={9} /></clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width={R} height={R} fill={`url(#${id})`} />
        {body}
        <rect width={R} height={R} rx={9} fill="none" stroke="#000" strokeOpacity={0.08} />
        <rect width={R} height={R / 2} fill="#fff" opacity={0.07} />
      </g>
    </svg>
  );
}
