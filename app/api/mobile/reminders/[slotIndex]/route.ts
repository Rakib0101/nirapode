import { prisma } from "@/lib/prisma";
import { getMobileSession, unauthorizedJson } from "@/lib/mobile-session";
import { zonedToUtc, DEFAULT_REMINDER_TIMEZONE, REMINDER_COUNTRIES } from "@/lib/timezones";
import { z } from "zod";
import { DEFAULT_REMINDER_CHANNEL, REMINDER_CHANNELS } from "@/lib/reminder-channels";

// Mirrors app/actions/reminders.ts saveReminderAction.
const schema = z.object({
  note: z.string().trim().optional(),
  remindDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  remindTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  channel: z.enum(REMINDER_CHANNELS).optional(),
  timezone: z.string().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ slotIndex: string }> }) {
  try {
    const session = await getMobileSession(req);
    if (!session) return unauthorizedJson();

    const slotIndex = Number((await params).slotIndex);
    if (!Number.isInteger(slotIndex) || slotIndex < 1 || slotIndex > 10) {
      return Response.json({ error: "Invalid slot." }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const parse = schema.safeParse(body);
    if (!parse.success) return Response.json({ error: parse.error.issues[0].message }, { status: 400 });

    const { remindDate, remindTime = "09:00", channel = DEFAULT_REMINDER_CHANNEL } = parse.data;
    const note = parse.data.note?.trim();
    const timezone = REMINDER_COUNTRIES.some((c) => c.timezone === parse.data.timezone) ? parse.data.timezone! : DEFAULT_REMINDER_TIMEZONE;

    const existing = await prisma.reminder.findUnique({ where: { userId_slotIndex: { userId: session.userId, slotIndex } } });
    if (slotIndex > 1 && (!existing || !existing.isUnlocked)) {
      return Response.json({ error: `Slot #${slotIndex} is locked. Please unlock it first.` }, { status: 400 });
    }

    let remindAt: Date | null = null;
    if (remindDate) {
      const [y, mo, d] = remindDate.split("-").map(Number);
      const [h, mi] = remindTime.split(":").map(Number);
      remindAt = zonedToUtc(y, mo, d, h || 0, mi || 0, timezone);
      if (isNaN(remindAt.getTime())) return Response.json({ error: "Invalid date or time." }, { status: 400 });
    }

    // Re-saving without changing the target time must not re-send a reminder
    // that already went out for that exact instant — only a genuinely new/
    // changed remindAt re-arms it. See app/actions/reminders.ts saveReminderAction
    // for the matching web-side fix.
    const sameTimeAsBefore =
      Boolean(existing?.remindAt) && Boolean(remindAt) && existing!.remindAt!.getTime() === remindAt!.getTime();
    // Only a real scheduled delivery counts: the cron disarms the slot and
    // stamps lastSentAt at or after remindAt. A "Test" send also stamps
    // lastSentAt (earlier, while the slot is still armed) and must not stop
    // the real reminder from firing when the user saves again.
    const alreadyDeliveredForThisTime =
      sameTimeAsBefore &&
      !existing!.isActive &&
      Boolean(existing!.lastSentAt) &&
      existing!.lastSentAt!.getTime() >= existing!.remindAt!.getTime();
    const isActive = Boolean(note && remindAt) && !alreadyDeliveredForThisTime;

    await prisma.reminder.upsert({
      where: { userId_slotIndex: { userId: session.userId, slotIndex } },
      create: { userId: session.userId, slotIndex, isUnlocked: true, note: note || null, remindAt, timezone, channel, isActive },
      update: { note: note || null, remindAt, timezone, channel, isActive },
    });

    return Response.json({ success: true, message: `Reminder for Slot #${slotIndex} saved!` });
  } catch (err: unknown) {
    console.error("Mobile reminder-save error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Failed to save reminder." }, { status: 500 });
  }
}
