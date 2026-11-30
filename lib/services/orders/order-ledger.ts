import type { Prisma } from "@prisma/client";

import { generateDocumentNumber } from "@/lib/services/scm/scm.utils";
import type { TransactionSource } from "@/types/domain";

/**
 * Sinkronisasi pesanan ke jurnal kas ERP (FinancialTransaction).
 *
 * - Pesanan yang sudah dibayar dicatat sebagai pemasukan:
 *   type `income`, category `sales`, source `manual`, `customerId` = pelanggan,
 *   `externalRef` = nomor pesanan. Satu baris per pesanan.
 * - Dipicu saat status menjadi `paid` dan `completed`. Pencatatan idempoten:
 *   bila sudah ada baris untuk nomor pesanan itu (apa pun statusnya), tidak dibuat lagi.
 * - Pesanan berbayar yang dibatalkan: baris jurnal ditandai `void` (bukan dihapus).
 *   Pengembalian dana ke pelanggan adalah urusan modul pembayaran (Tahap 4).
 *
 * Agar dashboard Tahap 1 tetap benar (HPP = quantity × unitCost pada transaksi
 * `sales`), baris ini memakai `quantity` = total unit pesanan dan `unitCost` = HPP
 * rata-rata tertimbang per unit (dibulatkan). Konsekuensinya baris ini tidak
 * punya `productId`, sehingga tidak masuk daftar "produk terlaris" dashboard.
 *
 * Tahap 4 TIDAK boleh membuat jurnal penjualan kedua untuk pesanan yang sama;
 * cukup memanggil updateOrderStatus(..., "paid") dan jurnal dibuat di sini.
 */

type Tx = Prisma.TransactionClient;

export interface LedgerActor {
  id: string;
}

const salesRefWhere = (orderNumber: string): Prisma.FinancialTransactionWhereInput => ({
  externalRef: orderNumber,
  type: "income",
  category: "sales",
});

/** Catat pemasukan pesanan. Mengembalikan true bila baris baru dibuat. */
export async function recordOrderSale(
  tx: Tx,
  orderId: string,
  actor: LedgerActor,
  occurredAt: Date = new Date(),
  source: TransactionSource = "manual",
): Promise<boolean> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      number: true,
      customerId: true,
      totalAmount: true,
      paidAt: true,
      customer: { select: { name: true } },
      items: { select: { quantity: true, unitCost: true } },
    },
  });

  const existing = await tx.financialTransaction.findFirst({
    where: salesRefWhere(order.number),
    select: { id: true },
  });
  if (existing) return false;

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalCost = order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitCost,
    0,
  );
  const when = order.paidAt ?? occurredAt;

  await tx.financialTransaction.create({
    data: {
      code: generateDocumentNumber("TRX", when),
      type: "income",
      category: "sales",
      amount: order.totalAmount,
      quantity: totalUnits > 0 ? totalUnits : null,
      unitPrice: null,
      unitCost: totalUnits > 0 ? Math.round(totalCost / totalUnits) : null,
      description: `Pesanan ${order.number} - ${order.customer.name}`,
      occurredAt: when,
      source,
      status: "posted",
      externalRef: order.number,
      productId: null,
      customerId: order.customerId,
      createdById: actor.id,
    },
  });
  return true;
}

/** Batalkan (void) pemasukan pesanan yang dibatalkan. Mengembalikan jumlah baris. */
export async function voidOrderSale(tx: Tx, orderNumber: string): Promise<number> {
  const result = await tx.financialTransaction.updateMany({
    where: { ...salesRefWhere(orderNumber), status: "posted" },
    data: { status: "void" },
  });
  return result.count;
}
