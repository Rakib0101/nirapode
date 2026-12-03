-- Product gallery: up to two extra photos per product.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- SGD → GCash: the form no longer asks how or from which account the user
-- paid (the screenshot is enough). Older rows keep their values.
ALTER TABLE "GcashTransfer" ALTER COLUMN "paymentMethod" DROP NOT NULL;
ALTER TABLE "GcashTransfer" ALTER COLUMN "payerAccount" DROP NOT NULL;

-- Pick & Put: the traveller's own route, typed in (e.g. "Singapore → Dhaka → Sylhet").
ALTER TABLE "PickPutTrip" ADD COLUMN IF NOT EXISTS "routeText" TEXT;
