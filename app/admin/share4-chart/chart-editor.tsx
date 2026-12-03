"use client";

import { useActionState, useState } from "react";
import { saveShare4ChartAction } from "@/app/actions/admin-share4-chart";
import { Share4LineChart } from "@/components/share4-chart";
import {
  SHARE4_CHART_COLORS,
  SHARE4_CHART_MAX_POINTS,
  SHARE4_CHART_MAX_SERIES,
  share4DateValue,
  type Share4Chart,
} from "@/lib/share4-chart-shared";

type Row = { date: string; price: string };
type Draft = { name: string; rows: Row[] };

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-border bg-white text-sm text-foreground focus:outline-none focus:border-brand";

function blankRow(): Row {
  return { date: "", price: "" };
}

// What gets saved: rows with neither a date nor a price are ignored, and so is
// a share with no name and no rows.
function toChart(drafts: Draft[]): Share4Chart {
  return {
    series: drafts
      .map((d) => ({
        name: d.name.trim(),
        rows: d.rows.filter((r) => r.date.trim() !== "" || r.price.trim() !== ""),
      }))
      .filter((d) => d.name !== "" || d.rows.length > 0)
      .map((d) => ({
        name: d.name,
        points: d.rows.map((r) => ({ date: r.date.trim(), price: r.price.trim() === "" ? NaN : Number(r.price) })),
      })),
  };
}

// Only complete, valid rows, for the live preview.
function previewChart(chart: Share4Chart): Share4Chart {
  return {
    series: chart.series.map((s, i) => ({
      name: s.name || `Share ${i + 1}`,
      points: s.points
        .filter((p) => Number.isFinite(share4DateValue(p.date)) && Number.isFinite(p.price) && p.price >= 0)
        .sort((a, b) => a.date.localeCompare(b.date)),
    })),
  };
}

export function Share4ChartEditor({ initial }: { initial: Share4Chart }) {
  const [state, action, pending] = useActionState(saveShare4ChartAction, null);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    initial.series.length > 0
      ? initial.series.map((s) => ({
          name: s.name,
          rows: s.points.length > 0 ? s.points.map((p) => ({ date: p.date, price: String(p.price) })) : [blankRow()],
        }))
      : [{ name: "", rows: [blankRow()] }]
  );
  const [dirty, setDirty] = useState(false);

  function update(fn: (d: Draft[]) => Draft[]) {
    setDrafts((prev) => fn(prev));
    setDirty(true);
  }
  const setName = (si: number, name: string) =>
    update((d) => d.map((s, i) => (i === si ? { ...s, name } : s)));
  const setRow = (si: number, ri: number, patch: Partial<Row>) =>
    update((d) => d.map((s, i) => (i === si ? { ...s, rows: s.rows.map((r, j) => (j === ri ? { ...r, ...patch } : r)) } : s)));
  const addRow = (si: number) =>
    update((d) =>
      d.map((s, i) => {
        if (i !== si) return s;
        // Start the new row from the last row's date + 1 day, for quick daily entry.
        const last = s.rows[s.rows.length - 1];
        const t = last ? share4DateValue(last.date) : NaN;
        const next = Number.isFinite(t) ? new Date(t + 86_400_000).toISOString().slice(0, 10) : "";
        return { ...s, rows: [...s.rows, { date: next, price: "" }] };
      })
    );
  const removeRow = (si: number, ri: number) =>
    update((d) => d.map((s, i) => (i === si ? { ...s, rows: s.rows.filter((_, j) => j !== ri) } : s)));
  const addSeries = () => update((d) => [...d, { name: "", rows: [blankRow()] }]);
  const removeSeries = (si: number) => update((d) => d.filter((_, i) => i !== si));

  const chart = toChart(drafts);
  const preview = previewChart(chart);

  return (
    <form
      action={(fd) => {
        setDirty(false);
        return action(fd);
      }}
      className="space-y-6"
    >
      <input type="hidden" name="chart" value={JSON.stringify(chart)} />

      <div className="bg-white rounded-xl border border-border p-4 sm:p-6">
        <h2 className="font-semibold text-foreground mb-1">Preview</h2>
        <p className="text-xs text-muted-foreground mb-4">How the chart looks on the Share 4 page (only complete rows are shown).</p>
        {preview.series.some((s) => s.points.length > 0) ? (
          <Share4LineChart chart={preview} />
        ) : (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Add a share name with at least one date and price. With no data, the chart is hidden on the Share 4 page.
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {drafts.map((s, si) => (
          <div key={si} className="bg-white rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-full"
                style={{ background: SHARE4_CHART_COLORS[si % SHARE4_CHART_COLORS.length] }}
                aria-hidden
              />
              <input
                value={s.name}
                onChange={(e) => setName(si, e.target.value)}
                placeholder={`Share name ${si + 1}`}
                maxLength={40}
                className={inputCls + " font-semibold"}
                aria-label={`Share ${si + 1} name`}
              />
              <button
                type="button"
                onClick={() => removeSeries(si)}
                className="shrink-0 text-xs text-red-600 font-semibold px-2 py-2 hover:underline"
              >
                Remove
              </button>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                <span>Date</span>
                <span>Price</span>
                <span className="w-7" />
              </div>
              {s.rows.map((r, ri) => (
                <div key={ri} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                  <input
                    type="date"
                    value={r.date}
                    onChange={(e) => setRow(si, ri, { date: e.target.value })}
                    className={inputCls}
                    aria-label="Date"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0}
                    value={r.price}
                    onChange={(e) => setRow(si, ri, { price: e.target.value })}
                    placeholder="0"
                    className={inputCls}
                    aria-label="Price"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(si, ri)}
                    className="w-7 h-7 rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove row"
                  >
                    ×
                  </button>
                </div>
              ))}
              {s.rows.length < SHARE4_CHART_MAX_POINTS && (
                <button type="button" onClick={() => addRow(si)} className="text-xs text-brand font-semibold hover:underline">
                  + Add date
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {drafts.length < SHARE4_CHART_MAX_SERIES && (
        <button
          type="button"
          onClick={addSeries}
          className="w-full sm:w-auto border border-dashed border-brand text-brand font-semibold text-sm px-4 py-2.5 rounded-xl hover:bg-brand-50"
        >
          + Add share ({drafts.length}/{SHARE4_CHART_MAX_SERIES})
        </button>
      )}

      <div className="sticky bottom-20 lg:bottom-4 z-10 flex flex-wrap items-center gap-3 bg-white/95 border border-border rounded-xl p-3 shadow-sm">
        <button
          type="submit"
          disabled={pending}
          className="bg-brand text-white font-semibold px-6 py-2.5 rounded-xl hover:bg-brand-dark transition-colors text-sm disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save chart"}
        </button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.success && !dirty && !pending && <p className="text-sm text-green-600">Saved. The Share 4 page now shows this chart.</p>}
      </div>
    </form>
  );
}
