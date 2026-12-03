// Share 4 price chart: the admin types in up to 5 share names, each with
// (date, price) points, and the Share 4 buy-request page shows them as a line
// chart. Client-safe (no prisma): types, colours and axis helpers live here;
// loading/saving is in lib/share4-chart.ts. The mobile app keeps a copy of the
// axis helpers in src/lib/share4-chart.ts.

export const SHARE4_CHART_MAX_SERIES = 5;
export const SHARE4_CHART_MAX_POINTS = 120;

export type Share4ChartPoint = { date: string; price: number }; // date is YYYY-MM-DD
export type Share4ChartSeries = { name: string; points: Share4ChartPoint[] };
export type Share4Chart = { series: Share4ChartSeries[] };

export const EMPTY_SHARE4_CHART: Share4Chart = { series: [] };

// Okabe-Ito based: tell-apart for colour-blind readers and readable on white.
export const SHARE4_CHART_COLORS = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#B8860B"] as const;

export function hasShare4ChartData(chart: Share4Chart | null | undefined): chart is Share4Chart {
  return !!chart && chart.series.some((s) => s.points.length > 0);
}

// "2026-12-03" → milliseconds at UTC midnight (NaN if it's not a real date).
export function share4DateValue(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return NaN;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])
    ? t
    : NaN;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-03" → "3 Dec" (or "3 Dec 26" when the chart spans more than one year).
export function formatShare4Date(date: string, withYear = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const base = `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]}`;
  return withYear ? `${base} ${m[1].slice(2)}` : base;
}

export function formatShare4Price(price: number): string {
  return price.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// Round-number y-axis ticks covering [min, max].
export function share4PriceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const rawStep = (max - min) / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

// Everything a renderer needs: sorted unique dates (with their x position as a
// 0..1 fraction of the time span), the y ticks, and the price range.
export type Share4ChartLayout = {
  dates: { date: string; x: number }[];
  ticks: number[];
  minPrice: number;
  maxPrice: number;
  spansYears: boolean;
  xOf: (date: string) => number; // 0..1
  yOf: (price: number) => number; // 0 (bottom) .. 1 (top)
};

export function layoutShare4Chart(chart: Share4Chart): Share4ChartLayout {
  const allDates = new Set<string>();
  const prices: number[] = [];
  for (const s of chart.series) {
    for (const p of s.points) {
      allDates.add(p.date);
      prices.push(p.price);
    }
  }
  const sorted = [...allDates].sort();
  const t0 = share4DateValue(sorted[0] ?? "");
  const t1 = share4DateValue(sorted[sorted.length - 1] ?? "");
  const span = t1 - t0;
  const xOf = (date: string) => (span > 0 ? (share4DateValue(date) - t0) / span : 0.5);

  const ticks = share4PriceTicks(Math.min(...prices), Math.max(...prices));
  const minPrice = ticks[0];
  const maxPrice = ticks[ticks.length - 1];
  const yOf = (price: number) => (maxPrice > minPrice ? (price - minPrice) / (maxPrice - minPrice) : 0.5);

  return {
    dates: sorted.map((date) => ({ date, x: xOf(date) })),
    ticks,
    minPrice,
    maxPrice,
    spansYears: sorted.length > 0 && sorted[0].slice(0, 4) !== sorted[sorted.length - 1].slice(0, 4),
    xOf,
    yOf,
  };
}

// Which date labels fit along an axis `width` px wide (always first and last).
export function share4DateLabels(dates: { date: string; x: number }[], width: number, minGap = 56): string[] {
  if (dates.length <= 2) return dates.map((d) => d.date);
  const out: { date: string; x: number }[] = [dates[0]];
  const last = dates[dates.length - 1];
  for (const d of dates.slice(1, -1)) {
    const prev = out[out.length - 1];
    if ((d.x - prev.x) * width >= minGap && (last.x - d.x) * width >= minGap) out.push(d);
  }
  if ((last.x - out[out.length - 1].x) * width >= minGap || out.length === 1) out.push(last);
  return out.map((d) => d.date);
}
