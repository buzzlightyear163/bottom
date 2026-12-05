/** Token mirror for SVG drawing (kept in sync with app/globals.css @theme). */
export const T = {
  page: "#090b0d",
  panel: "#101317",
  raised: "#151a1f",
  hover: "#1b2127",
  line: "#1a1f25",
  lineStrong: "#262d35",
  fg: "#f2f4f6",
  muted: "#aeb5be",
  subtle: "#7b838e",
  faint: "#566069",
  accent: "#7ccba8",
  accentStrong: "#a3e0c3",
  accentPale: "#d2f2e2",
  accentInk: "#06130d",
  mono: 'var(--font-geist-mono, "Geist Mono"), ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

function mix(a: string, b: string, t: number) {
  const A = rgb(a);
  const B = rgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}

const HEAT: Array<[number, string]> = [
  [0, "#121c19"],
  [0.35, "#1b3b30"],
  [0.7, "#3d7d62"],
  [0.9, "#69b893"],
  [1, T.accentStrong],
];

/**
 * Prediction-density ramp: deep green-black → mint → pale mint.
 * `k` is the bucket's share of the busiest bucket (0–1).
 */
export function heat(k: number): string {
  const x = Math.max(0, Math.min(1, k));
  for (let i = 1; i < HEAT.length; i++) {
    const [k1, c1] = HEAT[i];
    const [k0, c0] = HEAT[i - 1];
    if (x <= k1) return mix(c0, c1, (x - k0) / (k1 - k0));
  }
  return HEAT[HEAT.length - 1][1];
}
