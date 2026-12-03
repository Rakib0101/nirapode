import { prisma } from "@/lib/prisma";
import { getMobileSession, unauthorizedJson } from "@/lib/mobile-session";
import { getCvFee, getSavedCv, saveCv } from "@/lib/cv";
import { defaultCv } from "@/lib/cv-shared";

// GET: the user's saved CV (or a starting example), the download fee and
// their wallet balance. PUT: save the CV (free).
export async function GET(req: Request) {
  try {
    const session = await getMobileSession(req);
    if (!session) return unauthorizedJson();

    const [saved, fee, user, wallet] = await Promise.all([
      getSavedCv(session.userId),
      getCvFee(),
      prisma.user.findUnique({ where: { id: session.userId }, select: { fullName: true, email: true, phone: true } }),
      prisma.wallet.findUnique({ where: { userId: session.userId }, select: { balance: true } }),
    ]);

    return Response.json({
      cv: saved ?? defaultCv({ fullName: user?.fullName, email: user?.email, phone: user?.phone ?? "" }),
      isSaved: Boolean(saved),
      fee,
      balance: wallet ? Number(wallet.balance) : 0,
    });
  } catch (err: unknown) {
    console.error("Mobile cv GET error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Failed to load your CV." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getMobileSession(req);
    if (!session) return unauthorizedJson();

    const body = await req.json().catch(() => null);
    const incoming = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    // The app has no photo picker: keep a photo added on the website.
    if (!("photo" in incoming)) {
      const existing = await getSavedCv(session.userId);
      incoming.photo = existing?.photo ?? null;
    }
    const cv = await saveCv(session.userId, incoming);
    return Response.json({ success: true, cv });
  } catch (err: unknown) {
    console.error("Mobile cv PUT error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Failed to save your CV." }, { status: 500 });
  }
}
