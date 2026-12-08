"use server";

import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { chargeCvDownload, saveCv, saveCvFee } from "@/lib/cv";
import { checkAdminPermission } from "@/lib/admin-permissions";

// Saving or editing the CV is free.
export async function saveCvAction(data: unknown): Promise<{ error?: string; success?: boolean }> {
  const session = await getSession();
  if (!session) return { error: "Please log in to save your CV." };
  await saveCv(session.userId, data);
  revalidatePath("/services/cv-builder");
  return { success: true };
}

// Charged on every download / print.
export async function deductCvFeeAction(): Promise<{
  error?: string;
  success?: boolean;
  fee?: number;
  newBalance?: number;
  needDeposit?: boolean;
}> {
  const session = await getSession();
  if (!session) {
    return { error: "Please log in to your account to generate and download your CV." };
  }

  const res = await chargeCvDownload(session.userId);
  if (!res.ok) return { error: res.error, needDeposit: res.needDeposit, fee: res.fee };

  revalidatePath("/wallet");
  revalidatePath("/dashboard");
  return { success: true, fee: res.fee, newBalance: res.newBalance };
}

// Admin → Settings: the CV download fee.
export async function saveCvFeeAction(
  _prev: { error?: string; success?: boolean } | null,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  if (!(await checkAdminPermission("settings", "edit"))) return { error: "Unauthorized." };
  const fee = Number(String(formData.get("fee") ?? "").trim());
  if (!Number.isFinite(fee) || fee < 0 || fee > 100000) return { error: "Enter a fee of 0 or more." };
  await saveCvFee(Math.round(fee * 100) / 100);
  revalidatePath("/admin/settings");
  revalidatePath("/services/cv-builder");
  return { success: true };
}
