import { getShare4Chart } from "@/lib/share4-chart";
import { getSiteContactSettings } from "@/lib/site-contact";

// Public: the admin-entered Share 4 price chart shown at the top of the app's
// Share 4 buy screen, plus the WhatsApp number for "SHARE4 CODE GET FROM WHATSAPP".
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [chart, contact] = await Promise.all([getShare4Chart(), getSiteContactSettings()]);
    return Response.json({ ...chart, whatsappNumber: contact.whatsappNumber });
  } catch (err: unknown) {
    console.error("Mobile share4-chart error:", err);
    return Response.json({ error: "Failed to load the Share 4 chart." }, { status: 500 });
  }
}
