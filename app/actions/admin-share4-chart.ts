"use server";

import { revalidatePath } from "next/cache";
import { checkAdminPermission } from "@/lib/admin-permissions";
import { saveShare4Chart, share4ChartSchema } from "@/lib/share4-chart";

type ActionState = { error?: string; success?: boolean } | null;

// Saves the whole Share 4 price chart. The editor sends it as one JSON string
// in the "chart" field.
export async function saveShare4ChartAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await checkAdminPermission("shares", "edit");
  if (!session) return { error: "You don't have access to share settings." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("chart") ?? ""));
  } catch {
    return { error: "Couldn't read the chart data." };
  }

  const parsed = share4ChartSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the chart data." };

  await saveShare4Chart(parsed.data);
  revalidatePath("/shares/buy-request");
  revalidatePath("/admin/share4-chart");
  return { success: true };
}
