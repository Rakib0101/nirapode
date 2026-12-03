import { getSession } from "@/lib/session";
import { getShareSgdRate, getShare4Amounts, getShare4ClosedDates } from "@/lib/share-pricing";
import { BuyRequestForm } from "./buy-request-form";
import Link from "next/link";
import { getShare4Chart } from "@/lib/share4-chart";
import { hasShare4ChartData } from "@/lib/share4-chart-shared";
import { getSiteContactSettings, formatWhatsAppLink } from "@/lib/site-contact";
import { Share4LineChart } from "@/components/share4-chart";

export default async function BuyRequestPage() {
  const [session, rate, amounts, closedDates, chart, contact] = await Promise.all([
    getSession(),
    getShareSgdRate(),
    getShare4Amounts(),
    getShare4ClosedDates(),
    getShare4Chart(),
    getSiteContactSettings(),
  ]);
  const whatsappHref = contact.whatsappNumber.replace(/[^\d]/g, "")
    ? formatWhatsAppLink(contact.whatsappNumber, "Hello, I would like to get the SHARE4 code.")
    : null;
  const codeText = "SHARE4 CODE GET FROM WHATSAPP";

  return (
    <div className="min-h-screen bg-muted">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Link href="/dashboard" className="hover:text-brand transition-colors">Dashboard</Link>
          <span>/</span>
          <Link href="/shares" className="hover:text-brand transition-colors">Shares</Link>
          <span>/</span>
          <span className="text-foreground">Buy Request</span>
        </div>

        {/* Admin-entered Share 4 price chart (Admin → Share 4 price chart) */}
        <div className="mb-6 space-y-3">
          {hasShare4ChartData(chart) && (
            <div className="bg-white rounded-2xl border border-border p-4 sm:p-6">
              <h2 className="font-bold text-foreground text-base sm:text-lg mb-3">Share 4 price chart</h2>
              <Share4LineChart chart={chart} />
            </div>
          )}
          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2.5 rounded-2xl bg-[#25D366] px-4 py-3.5 text-center text-base sm:text-lg font-extrabold tracking-wide text-white shadow-sm hover:bg-[#1ebe5b] transition-colors"
            >
              <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 01-4.8-1.32l-.35-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 01-1.45-5.02c0-5.2 4.24-9.44 9.46-9.44a9.4 9.4 0 016.68 2.77 9.38 9.38 0 012.77 6.68c0 5.21-4.24 9.45-9.46 9.45zm8.05-17.5A11.3 11.3 0 0012.05.67C5.78.67.67 5.77.67 12.04c0 2 .52 3.96 1.52 5.69L.57 23.33l5.73-1.5a11.36 11.36 0 005.44 1.38h.01c6.27 0 11.37-5.1 11.38-11.37 0-3.04-1.18-5.9-3.33-8.04z" />
              </svg>
              {codeText}
            </a>
          ) : (
            <p className="rounded-2xl border-2 border-[#25D366] bg-green-50 px-4 py-3.5 text-center text-base sm:text-lg font-extrabold tracking-wide text-green-800">
              {codeText}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-border overflow-hidden">
          <div className="px-7 py-5 border-b border-border">
            <h1 className="font-bold text-foreground text-xl">Request to Buy Shares</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Tell us the share number you want, the size, your offered price, and your preferred date. Admin will review and get in touch.
            </p>
          </div>

          {session ? (
            <BuyRequestForm defaultName={session.fullName} rate={rate} amounts={amounts} closedDates={closedDates} />
          ) : (
            <div className="p-10 text-center">
              <div className="text-5xl mb-4">📈</div>
              <h2 className="font-bold text-foreground text-xl mb-2">Login to Submit a Buy Request</h2>
              <p className="text-muted-foreground text-sm mb-6">You need to be logged in to request buying shares.</p>
              <div className="flex justify-center gap-3">
                <Link href="/login" className="bg-brand text-white font-semibold px-6 py-2.5 rounded-xl hover:bg-brand-dark transition-colors text-sm">
                  Login
                </Link>
                <Link href="/register" className="border border-border text-foreground font-semibold px-6 py-2.5 rounded-xl hover:bg-muted transition-colors text-sm">
                  Register
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="mt-5 bg-blue-50 border border-blue-200 rounded-xl p-5 text-sm text-blue-800 space-y-1.5">
          <p className="font-semibold">How buy requests work</p>
          <ol className="space-y-1 text-xs text-blue-700 list-decimal list-inside">
            <li>Submit your request with share number, size, price and preferred date</li>
            <li>Admin reviews your request</li>
            <li>Once approved, admin will contact you to complete the purchase</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
