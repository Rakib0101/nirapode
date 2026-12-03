"use client";

import { useEffect, useRef, useState } from "react";
import {
  SHARE4_CHART_COLORS,
  formatShare4Date,
  formatShare4Price,
  hasShare4ChartData,
  layoutShare4Chart,
  share4DateLabels,
  type Share4Chart,
} from "@/lib/share4-chart-shared";

// Line chart of the admin-entered Share 4 prices: one coloured line per share,
// dates along the bottom, price up the side. Plain SVG sized to its container
// (so text stays readable on phones); tap or hover to see the values for a date.
export function Share4LineChart({ chart, title = "Share 4 price chart" }: { chart: Share4Chart; title?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!hasShare4ChartData(chart)) return null;

  const series = chart.series
    .map((s, i) => ({ ...s, color: SHARE4_CHART_COLORS[i % SHARE4_CHART_COLORS.length] }))
    .filter((s) => s.points.length > 0);
  const layout = layoutShare4Chart({ series });

  const height = width < 480 ? 230 : 280;
  const tickLabels = layout.ticks.map(formatShare4Price);
  const padL = Math.max(...tickLabels.map((t) => t.length)) * 7 + 12;
  const padR = 16;
  const padT = 12;
  const padB = 28;
  const plotW = Math.max(10, width - padL - padR);
  const plotH = height - padT - padB;
  const px = (date: string) => padL + layout.xOf(date) * plotW;
  const py = (price: number) => padT + (1 - layout.yOf(price)) * plotH;
  const xLabels = share4DateLabels(layout.dates, plotW);
  const manyPoints = layout.dates.length > 40;

  const activeDate = active !== null ? layout.dates[active]?.date : undefined;

  function pick(clientX: number, target: SVGSVGElement) {
    const rect = target.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * width;
    let best = 0;
    let bestDist = Infinity;
    layout.dates.forEach((d, i) => {
      const dist = Math.abs(padL + d.x * plotW - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setActive(best);
  }

  const tooltipRows = activeDate
    ? series
        .map((s) => ({ name: s.name, color: s.color, point: s.points.find((p) => p.date === activeDate) }))
        .filter((r) => r.point)
    : [];
  const tipX = activeDate ? px(activeDate) : 0;
  const tipOnLeft = tipX > width / 2;

  return (
    <div className="space-y-3">
      <div ref={boxRef} className="relative w-full overflow-hidden select-none">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title}: ${series.map((s) => s.name).join(", ")}`}
          className="block touch-pan-y"
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setActive(null);
          }}
        >
          {/* y gridlines + price labels */}
          {layout.ticks.map((t, i) => (
            <g key={t}>
              <line
                x1={padL}
                x2={padL + plotW}
                y1={py(t)}
                y2={py(t)}
                stroke="var(--color-border)"
                strokeDasharray={i === 0 ? undefined : "3 3"}
              />
              <text x={padL - 6} y={py(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--color-muted-foreground)">
                {tickLabels[i]}
              </text>
            </g>
          ))}

          {/* date labels */}
          {xLabels.map((d, i) => (
            <text
              key={d}
              x={px(d)}
              y={height - 8}
              textAnchor={xLabels.length > 1 && i === 0 ? "start" : xLabels.length > 1 && i === xLabels.length - 1 ? "end" : "middle"}
              fontSize={11}
              fill="var(--color-muted-foreground)"
            >
              {formatShare4Date(d, layout.spansYears)}
            </text>
          ))}

          {activeDate && (
            <line x1={tipX} x2={tipX} y1={padT} y2={padT + plotH} stroke="var(--color-muted-foreground)" strokeWidth={1} opacity={0.5} />
          )}

          {series.map((s, si) => (
            <g key={si}>
              {s.points.length > 1 && (
                <polyline
                  points={s.points.map((p) => `${px(p.date)},${py(p.price)}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {s.points.map((p) => {
                const on = p.date === activeDate;
                if (manyPoints && !on && s.points.length > 1) return null;
                return (
                  <circle
                    key={p.date}
                    cx={px(p.date)}
                    cy={py(p.price)}
                    r={on ? 5 : 3.5}
                    fill={on ? s.color : "var(--color-card)"}
                    stroke={s.color}
                    strokeWidth={2}
                  />
                );
              })}
            </g>
          ))}
        </svg>

        {activeDate && tooltipRows.length > 0 && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-32 max-w-[70%] rounded-lg border border-border bg-white px-3 py-2 text-xs shadow-lg"
            style={tipOnLeft ? { right: width - tipX + 8 } : { left: tipX + 8 }}
          >
            <p className="font-semibold text-foreground mb-1">{formatShare4Date(activeDate, true)}</p>
            {tooltipRows.map((r, i) => (
              <p key={i} className="flex items-center gap-1.5 text-foreground">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: r.color }} />
                <span className="truncate">{r.name}</span>
                <span className="ml-auto pl-2 font-semibold tabular-nums">{formatShare4Price(r.point!.price)}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      {/* legend with each share's latest price */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {series.map((s, i) => {
          const last = s.points[s.points.length - 1];
          return (
            <li key={i} className="flex items-center gap-1.5">
              <span className="inline-block h-0.75 w-4 rounded-full" style={{ background: s.color }} />
              <span className="font-medium text-foreground">{s.name}</span>
              <span className="text-muted-foreground tabular-nums">{formatShare4Price(last.price)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
