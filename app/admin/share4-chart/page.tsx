import Link from "next/link";
import { getShare4Chart } from "@/lib/share4-chart";
import { Share4ChartEditor } from "./chart-editor";

export default async function AdminShare4ChartPage() {
  const chart = await getShare4Chart();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Share 4 price chart</h1>
          <p className="text-sm text-muted-foreground">
            Up to 5 shares. For each share, enter a name and its price on each date. The line chart is shown at the top
            of the Share 4 buy page (website and app), above &ldquo;SHARE4 CODE GET FROM WHATSAPP&rdquo;.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href="/shares/buy-request" target="_blank" className="text-sm border border-border px-3 py-2 rounded-lg hover:bg-muted">
            View page
          </Link>
          <Link href="/admin/shares" className="text-sm border border-border px-3 py-2 rounded-lg hover:bg-muted">
            ← Shares
          </Link>
        </div>
      </div>

      <Share4ChartEditor initial={chart} />
    </div>
  );
}
