import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  EMPTY_SHARE4_CHART,
  SHARE4_CHART_MAX_POINTS,
  SHARE4_CHART_MAX_SERIES,
  share4DateValue,
  type Share4Chart,
} from "@/lib/share4-chart-shared";

// The Share 4 price chart is stored as JSON in SiteSetting (no own table).
const KEY = "share4_chart";

const pointSchema = z.object({
  date: z
    .string()
    .trim()
    .refine((d) => Number.isFinite(share4DateValue(d)), "Each row needs a valid date."),
  price: z
    .number({ message: "Each row needs a price." })
    .refine((n) => Number.isFinite(n), "Each row needs a price.")
    .min(0, "Prices can't be negative.")
    .max(1_000_000_000, "That price is too large."),
});

const seriesSchema = z.object({
  name: z.string().trim().min(1, "Every share needs a name.").max(40, "Share names can be at most 40 characters."),
  points: z
    .array(pointSchema)
    .max(SHARE4_CHART_MAX_POINTS, `At most ${SHARE4_CHART_MAX_POINTS} rows per share.`),
});

export const share4ChartSchema = z
  .object({
    series: z.array(seriesSchema).max(SHARE4_CHART_MAX_SERIES, `At most ${SHARE4_CHART_MAX_SERIES} shares.`),
  })
  .superRefine((chart, ctx) => {
    const names = new Set<string>();
    chart.series.forEach((s, i) => {
      const lower = s.name.toLowerCase();
      if (names.has(lower)) {
        ctx.addIssue({ code: "custom", message: `The share name "${s.name}" is used twice.`, path: ["series", i] });
      }
      names.add(lower);
      const seen = new Set<string>();
      for (const p of s.points) {
        if (seen.has(p.date)) {
          ctx.addIssue({ code: "custom", message: `"${s.name}" has the date ${p.date} twice.`, path: ["series", i] });
          return;
        }
        seen.add(p.date);
      }
    });
  })
  .transform((chart) => ({
    series: chart.series.map((s) => ({
      name: s.name,
      points: [...s.points].sort((a, b) => a.date.localeCompare(b.date)),
    })),
  }));

export async function getShare4Chart(): Promise<Share4Chart> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
    if (!row?.value) return EMPTY_SHARE4_CHART;
    const parsed = share4ChartSchema.safeParse(JSON.parse(row.value));
    return parsed.success ? parsed.data : EMPTY_SHARE4_CHART;
  } catch {
    return EMPTY_SHARE4_CHART;
  }
}

export async function saveShare4Chart(chart: Share4Chart): Promise<void> {
  const value = JSON.stringify(chart);
  await prisma.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
