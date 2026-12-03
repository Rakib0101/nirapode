// CV builder, server side: saved CVs and the per-download fee. Shared by the
// website actions (app/actions/cv-builder.ts) and the mobile API
// (app/api/mobile/services/cv-builder/*).
import { prisma } from "@/lib/prisma";
import { parseCv, type CvData } from "@/lib/cv-shared";

export const CV_FEE_SETTING = "cv_download_fee";
const DEFAULT_CV_FEE = 30;

// Admin sets the fee in Admin → Settings. Before that, the old source still
// works: the price of an Apply service named "CV"/"Resume", else ৳30.
export async function getCvFee(): Promise<number> {
  const setting = await prisma.siteSetting.findUnique({ where: { key: CV_FEE_SETTING } });
  const fromSetting = setting ? Number(setting.value) : NaN;
  if (Number.isFinite(fromSetting) && fromSetting >= 0) return fromSetting;

  const cvService = await prisma.applyService.findFirst({
    where: {
      OR: [
        { name: { contains: "Resume", mode: "insensitive" } },
        { name: { contains: "CV", mode: "insensitive" } },
      ],
    },
    select: { price: true },
  });
  return cvService?.price ? Number(cvService.price) : DEFAULT_CV_FEE;
}

export async function saveCvFee(fee: number): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: CV_FEE_SETTING },
    create: { key: CV_FEE_SETTING, value: String(fee) },
    update: { value: String(fee) },
  });
}

export async function getSavedCv(userId: string): Promise<CvData | null> {
  const row = await prisma.cvProfile.findUnique({ where: { userId } });
  return row ? parseCv(row.data) : null;
}

// Saving and editing are free.
export async function saveCv(userId: string, input: unknown): Promise<CvData> {
  const data = parseCv(input);
  await prisma.cvProfile.upsert({
    where: { userId },
    create: { userId, data },
    update: { data },
  });
  return data;
}

export type CvChargeResult =
  | { ok: true; fee: number; newBalance: number }
  | { ok: false; error: string; needDeposit: boolean; fee: number };

// Every download or print is charged. The balance check and the deduction
// are one conditional update, so two quick taps can't overdraw the wallet.
export async function chargeCvDownload(userId: string): Promise<CvChargeResult> {
  const fee = await getCvFee();
  if (fee <= 0) return { ok: true, fee: 0, newBalance: await balanceOf(userId) };

  try {
    const newBalance = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) throw new LowBalance(0);
      const before = Number(wallet.balance);
      const { count } = await tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: fee } },
        data: { balance: { decrement: fee } },
      });
      if (count === 0) throw new LowBalance(before);
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "SERVICE_FEE",
          amount: fee,
          description: "CV download / print",
          balanceBefore: before,
          balanceAfter: before - fee,
        },
      });
      await tx.notification.create({
        data: {
          userId,
          title: "CV download fee",
          message: `৳${fee.toFixed(2)} was deducted from your wallet for downloading your CV.`,
          type: "WALLET",
        },
      });
      return before - fee;
    });
    return { ok: true, fee, newBalance };
  } catch (err) {
    if (err instanceof LowBalance) {
      return {
        ok: false,
        needDeposit: true,
        fee,
        error: `Insufficient wallet balance (৳${err.balance.toFixed(2)}). Each CV download costs ৳${fee.toFixed(2)}. Please deposit funds to your wallet.`,
      };
    }
    throw err;
  }
}

class LowBalance extends Error {
  constructor(public balance: number) {
    super("Insufficient balance");
  }
}

async function balanceOf(userId: string): Promise<number> {
  const wallet = await prisma.wallet.findUnique({ where: { userId }, select: { balance: true } });
  return wallet ? Number(wallet.balance) : 0;
}
