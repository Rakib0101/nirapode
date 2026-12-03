import { getMobileSession, unauthorizedJson } from "@/lib/mobile-session";
import { chargeCvDownload } from "@/lib/cv";

// Charged on every CV download / print, same as the website
// (app/actions/cv-builder.ts deductCvFeeAction). Fee is set in Admin → Settings.
export async function POST(req: Request) {
  try {
    const session = await getMobileSession(req);
    if (!session) return unauthorizedJson();

    const res = await chargeCvDownload(session.userId);
    if (!res.ok) {
      return Response.json({ error: res.error, needDeposit: res.needDeposit, fee: res.fee }, { status: 400 });
    }
    return Response.json({ success: true, fee: res.fee, newBalance: res.newBalance });
  } catch (err: unknown) {
    console.error("Mobile cv-fee error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Failed to process CV fee." }, { status: 500 });
  }
}
