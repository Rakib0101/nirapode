-- Withdrawal payouts: prepaid electricity meter and mobile recharge.
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'METER_RECHARGE';
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'MOBILE_RECHARGE';

-- Product orders are paid from the wallet when an admin confirms them.
ALTER TYPE "WalletTxType" ADD VALUE IF NOT EXISTS 'PRODUCT_PURCHASE';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "refundedAt" TIMESTAMP(3);

-- Saved CVs (CV builder).
CREATE TABLE IF NOT EXISTS "CvProfile" (
  "id"        TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "data"      JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CvProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CvProfile_userId_key" ON "CvProfile"("userId");
DO $$ BEGIN
  ALTER TABLE "CvProfile" ADD CONSTRAINT "CvProfile_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
