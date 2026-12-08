"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { checkAdminPermission } from "@/lib/admin-permissions";
import type { AdminAction } from "@/lib/admin-sections";
import { notifyAdmin, notifyUser } from "@/lib/notifications";
import { sendPushToUser } from "@/lib/push";
import { isValidImageRef } from "@/lib/storage";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type State = { error?: string; success?: boolean; message?: string } | null;

async function authAdmin(action: AdminAction) {
  const session = await checkAdminPermission("products", action);
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session;
}

function revalidateProductPaths() {
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/admin/products");
}

// The two optional extra photos. Only our own uploads (or an image URL a
// product already had) are kept; blanks are dropped.
function parseExtraImages(formData: FormData): string[] {
  return ["extraImage1", "extraImage2"]
    .map((k) => String(formData.get(k) ?? "").trim())
    .filter((v) => v && (isValidImageRef(v) || v.startsWith("https://")));
}

function parsePrice(raw: FormDataEntryValue | null): number | null {
  const n = parseFloat(String(raw ?? "").trim());
  if (isNaN(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

// ── Admin: product catalog CRUD ──────────────────────────────────────────────

export async function addProductAction(_prev: State, formData: FormData): Promise<State> {
  try { await authAdmin("create"); } catch { return { error: "Unauthorized." }; }

  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const imageUrl = (formData.get("imageUrl") as string)?.trim() || null;
  const images = parseExtraImages(formData);
  const price = parsePrice(formData.get("price"));
  const rawStock = (formData.get("stock") as string)?.trim();

  if (!name || name.length < 2) return { error: "Product name is required." };
  if (price === null) return { error: "Enter a valid price (0 or more)." };

  // Blank stock = untracked/unlimited, which is different from 0 (sold out).
  let stock: number | null = null;
  if (rawStock) {
    const s = parseInt(rawStock, 10);
    if (isNaN(s) || s < 0) return { error: "Stock must be 0 or more, or left blank for unlimited." };
    stock = s;
  }

  const count = await prisma.product.count();
  await prisma.product.create({
    data: { name, description, imageUrl, images, price, stock, sortOrder: count },
  });

  revalidateProductPaths();
  return { success: true };
}

export async function updateProductAction(_prev: State, formData: FormData): Promise<State> {
  try { await authAdmin("edit"); } catch { return { error: "Unauthorized." }; }

  const id = formData.get("id") as string;
  if (!id) return { error: "Missing product id." };

  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const imageUrl = (formData.get("imageUrl") as string)?.trim() || null;
  const images = parseExtraImages(formData);
  const price = parsePrice(formData.get("price"));
  const rawStock = (formData.get("stock") as string)?.trim();

  if (!name || name.length < 2) return { error: "Product name is required." };
  if (price === null) return { error: "Enter a valid price (0 or more)." };

  let stock: number | null = null;
  if (rawStock) {
    const s = parseInt(rawStock, 10);
    if (isNaN(s) || s < 0) return { error: "Stock must be 0 or more, or left blank for unlimited." };
    stock = s;
  }

  await prisma.product.update({ where: { id }, data: { name, description, imageUrl, images, price, stock } });

  revalidateProductPaths();
  return { success: true };
}

export async function toggleProductActiveAction(id: string): Promise<void> {
  await authAdmin("edit");
  const product = await prisma.product.findUnique({ where: { id }, select: { isActive: true } });
  if (!product) return;
  await prisma.product.update({ where: { id }, data: { isActive: !product.isActive } });
  revalidateProductPaths();
}

export async function deleteProductAction(id: string): Promise<void> {
  await authAdmin("delete");
  // Orders keep a historical reference to the product, so deleting one that
  // has already been ordered would break that trail — deactivate instead.
  const orderCount = await prisma.productOrder.count({ where: { productId: id } });
  if (orderCount > 0) {
    await prisma.product.update({ where: { id }, data: { isActive: false } });
  } else {
    await prisma.product.delete({ where: { id } });
  }
  revalidateProductPaths();
}

// ── Customer: place an order ─────────────────────────────────────────────────

export async function placeProductOrderAction(_prev: State, formData: FormData): Promise<State> {
  const session = await getSession();
  if (!session) redirect("/login");

  const productId = (formData.get("productId") as string)?.trim();
  const fullName = (formData.get("fullName") as string)?.trim();
  const phone = (formData.get("phone") as string)?.trim();
  const address = (formData.get("address") as string)?.trim() || null;
  const note = (formData.get("note") as string)?.trim() || null;
  const quantity = parseInt((formData.get("quantity") as string) ?? "1", 10);

  if (!productId) return { error: "Missing product." };
  if (!fullName || fullName.length < 2) return { error: "Enter your full name." };
  if (!phone || phone.length < 6) return { error: "Enter a valid phone number." };
  if (isNaN(quantity) || quantity < 1) return { error: "Quantity must be at least 1." };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || !product.isActive) return { error: "This product is no longer available." };
  if (product.stock !== null && product.stock < quantity) {
    return { error: product.stock === 0 ? "This product is out of stock." : `Only ${product.stock} left in stock.` };
  }

  const unitPrice = Number(product.price);
  const totalAmount = Math.round(unitPrice * quantity * 100) / 100;

  await prisma.productOrder.create({
    data: {
      productId,
      userId: session.userId,
      fullName,
      phone,
      address,
      note,
      quantity,
      unitPrice,
      totalAmount,
    },
  });

  await notifyAdmin({
    subject: `New product order — ${product.name}`,
    heading: "New Product Order",
    lines: [
      { label: "Customer", value: `${fullName} (${session.email})` },
      { label: "Product", value: product.name },
      { label: "Quantity", value: String(quantity) },
      { label: "Total", value: `৳${totalAmount.toFixed(2)}` },
      { label: "Phone", value: phone },
    ],
    actionPath: "/admin/products",
  });

  revalidateProductPaths();
  return {
    success: true,
    message: "Order placed! When our team confirms it, the total is paid from your wallet balance.",
  };
}

// ── Admin: order status ──────────────────────────────────────────────────────

type OrderStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "REJECTED";

class InsufficientBalance extends Error {
  constructor(public balance: number) {
    super("Insufficient balance");
  }
}

// Bell notification, phone popup and email. Never throws: a failed message
// must not undo or block the admin's action.
async function tellCustomer(opts: {
  userId: string;
  email: string | null;
  orderId: string;
  title: string;
  message: string;
  lines: { label: string; value: string }[];
}) {
  try {
    await prisma.notification.create({
      data: { userId: opts.userId, title: opts.title, message: opts.message, type: "PURCHASE" },
    });
  } catch (err) {
    console.error("[products] notification failed:", err);
  }
  try {
    await sendPushToUser(opts.userId, {
      title: opts.title,
      body: opts.message,
      data: { kind: "product-order", url: "/more/products" },
      url: "/products",
      tag: `product-order-${opts.orderId}`,
    });
  } catch (err) {
    console.error("[products] push failed:", err);
  }
  if (opts.email) {
    await notifyUser({ to: opts.email, subject: opts.title, heading: opts.title, message: opts.message, lines: opts.lines });
  }
}

// Confirming an order (Processing or Completed) charges the customer's
// wallet once. If the balance is too low the status is left unchanged and
// the customer is asked to top up. Rejecting a paid order refunds it.
export async function updateProductOrderStatusAction(
  orderId: string,
  status: OrderStatus,
  adminNote?: string
): Promise<{ error?: string; message?: string }> {
  try { await authAdmin("edit"); } catch { return { error: "Unauthorized." }; }

  const order = await prisma.productOrder.findUnique({
    where: { id: orderId },
    include: {
      product: { select: { name: true } },
      user: { select: { email: true } },
      checkoutItem: { select: { id: true } },
    },
  });
  if (!order) return { error: "Order not found." };

  const amount = Number(order.totalAmount);
  const charged = Boolean(order.paidAt) && !order.refundedAt;
  const confirming = status === "IN_PROGRESS" || status === "COMPLETED";
  // Only an order leaving Pending (or a rejected one being re-confirmed) is
  // charged. Orders from before wallet payment existed, and orders billed
  // through a checkout invoice, are never charged here.
  const mustCharge =
    confirming &&
    !charged &&
    amount > 0 &&
    !order.checkoutItem &&
    (order.status === "PENDING" || order.status === "REJECTED");
  const mustRefund = (status === "REJECTED" || status === "PENDING") && charged;
  const note = adminNote !== undefined ? { adminNote: adminNote.trim() || null } : {};
  const lines = [
    { label: "Product", value: order.product.name },
    { label: "Quantity", value: String(order.quantity) },
    { label: "Total", value: `৳${amount.toFixed(2)}` },
  ];

  try {
    await prisma.$transaction(async (tx) => {
      if (mustCharge) {
        // Claim the charge first, so two clicks can never charge twice.
        const claim = await tx.productOrder.updateMany({
          where: { id: orderId, OR: [{ paidAt: null }, { refundedAt: { not: null } }] },
          data: { paidAt: new Date(), refundedAt: null, status, ...note },
        });
        if (claim.count === 0) throw new Error("This order was already charged. Refresh and try again.");
        const wallet = await tx.wallet.findUnique({ where: { userId: order.userId } });
        const balanceBefore = wallet ? Number(wallet.balance) : 0;
        const debit = wallet
          ? await tx.wallet.updateMany({
              where: { id: wallet.id, balance: { gte: amount } },
              data: { balance: { decrement: amount } },
            })
          : { count: 0 };
        if (!wallet || debit.count === 0) throw new InsufficientBalance(balanceBefore);
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "PRODUCT_PURCHASE",
            amount,
            description: `Product order: ${order.product.name} x${order.quantity}`,
            balanceBefore,
            balanceAfter: balanceBefore - amount,
          },
        });
      } else if (mustRefund) {
        const claim = await tx.productOrder.updateMany({
          where: { id: orderId, paidAt: { not: null }, refundedAt: null },
          data: { refundedAt: new Date(), status, ...note },
        });
        if (claim.count === 0) throw new Error("This order was already refunded. Refresh and try again.");
        const wallet = await tx.wallet.upsert({
          where: { userId: order.userId },
          create: { userId: order.userId, balance: amount },
          update: { balance: { increment: amount } },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "REFUND",
            amount,
            description: `Refund — product order rejected: ${order.product.name} x${order.quantity}`,
            balanceBefore: Number(wallet.balance) - amount,
            balanceAfter: Number(wallet.balance),
          },
        });
      } else {
        await tx.productOrder.update({ where: { id: orderId }, data: { status, ...note } });
      }
    });
  } catch (err) {
    if (err instanceof InsufficientBalance) {
      const short = amount - err.balance;
      await tellCustomer({
        userId: order.userId,
        email: order.user.email,
        orderId,
        title: "Top up to confirm your order",
        message: `We're ready to confirm your order for ${order.product.name}, but your wallet balance (৳${err.balance.toFixed(2)}) is lower than the total ৳${amount.toFixed(2)}. Please top up at least ৳${short.toFixed(2)}.`,
        lines,
      });
      revalidatePath("/admin/products");
      return {
        error: `Customer's balance is too low (৳${err.balance.toFixed(2)} of ৳${amount.toFixed(2)}). Nothing was charged; they've been asked to top up.`,
      };
    }
    return { error: err instanceof Error ? err.message : "Couldn't update the order." };
  }

  revalidatePath("/admin/products");
  revalidatePath("/products");
  revalidatePath("/wallet");

  if (order.status !== status && status !== "PENDING") {
    const text = ORDER_STATUS_TEXT[status];
    const extra = mustCharge
      ? ` ৳${amount.toFixed(2)} was paid from your wallet.`
      : mustRefund
        ? ` ৳${amount.toFixed(2)} was refunded to your wallet.`
        : "";
    const noteText = adminNote?.trim() || order.adminNote;
    await tellCustomer({
      userId: order.userId,
      email: order.user.email,
      orderId,
      title: `${text.title}: ${order.product.name}`,
      message: `${text.message}${extra}${noteText ? ` Note from our team: ${noteText}` : ""}`,
      lines,
    });
  }

  if (mustCharge) return { message: `Confirmed. ৳${amount.toFixed(2)} was taken from the customer's wallet.` };
  if (mustRefund) return { message: `Done. ৳${amount.toFixed(2)} was refunded to the customer's wallet.` };
  return { message: "Updated." };
}

const ORDER_STATUS_TEXT: Record<"IN_PROGRESS" | "COMPLETED" | "REJECTED", { title: string; message: string }> = {
  IN_PROGRESS: { title: "Order confirmed", message: "Your order is confirmed and being processed." },
  COMPLETED: { title: "Order completed", message: "Your order is complete. Thank you for shopping with Nirapode!" },
  REJECTED: { title: "Order rejected", message: "Sorry, your order could not be completed." },
};
