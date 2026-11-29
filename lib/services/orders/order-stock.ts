import type { Prisma } from "@prisma/client";

import { createStockMovementInTx } from "@/lib/services/scm/stock.service";

/**
 * Stok pesanan — SATU-SATUNYA pintu mutasi stok untuk modul pesanan.
 *
 * Semua perubahan stok lewat `createStockMovementInTx` (service SCM): FIFO batch,
 * tolak stok negatif, dan setiap perubahan meninggalkan `StockMovement`.
 * Modul ini TIDAK PERNAH menulis `Product.stockQty` langsung.
 *
 * KEBIJAKAN: stok dikurangi saat pesanan DIBUAT (status pending_payment), bukan
 * saat dibayar. Alasannya, stok beku terbatas dan pesanan yang belum dibayar tetap
 * harus "mengunci" barang agar tidak terjual ganda. Stok dikembalikan saat
 * pesanan dibatalkan. Konsekuensi untuk Tahap 4: pesanan pending_payment yang
 * kedaluwarsa harus dibatalkan (updateOrderStatus → cancelled) agar stok kembali.
 *
 * Jejak di StockMovement diidentifikasi lewat catatan (note):
 *   keluar  : "Pesanan <nomor>"                (type out,  reason sale)
 *   kembali : "Pembatalan pesanan <nomor>"     (type in,   reason return)
 */

type Tx = Prisma.TransactionClient;

export interface StockActor {
  id: string;
  role: string;
}

export interface StockOrder {
  number: string;
  items: Array<{ productId: string; quantity: number }>;
}

const saleNote = (orderNumber: string) => `Pesanan ${orderNumber}`;
const returnNote = (orderNumber: string) => `Pembatalan pesanan ${orderNumber}`;

function noteMatches(note: string | null, expected: string): boolean {
  return note === expected || (note?.startsWith(`${expected} · `) ?? false);
}

/** Kurangi stok setiap item pesanan (FIFO). Gagal bila stok tidak cukup. */
export async function deductOrderStock(
  tx: Tx,
  order: StockOrder,
  actor: StockActor,
): Promise<void> {
  for (const item of order.items) {
    await createStockMovementInTx(
      tx,
      {
        productId: item.productId,
        type: "out",
        quantity: item.quantity,
        reason: "sale",
        note: saleNote(order.number),
      },
      actor,
    );
  }
}

/**
 * Kembalikan stok pesanan yang dibatalkan.
 *
 * Aman dipanggil berulang dan aman untuk pesanan yang tidak pernah mengurangi
 * stok (mis. data seed): jumlah yang dikembalikan dihitung dari mutasi nyata,
 * yaitu stok keluar atas pesanan ini dikurangi yang sudah dikembalikan.
 *
 * Stok kembali sebagai mutasi `in`/`return` lewat service SCM, lalu sisa
 * (`remainingQty`) BATCH ASAL dipulihkan sesuai alokasi FIFO saat penjualan
 * (lihat restoreConsumedBatches). Dengan begitu total stok produk dan total sisa
 * batch tetap sama, dan pelacakan kedaluwarsa cold-chain tetap akurat.
 */
export async function restoreOrderStock(
  tx: Tx,
  order: StockOrder,
  actor: StockActor,
): Promise<void> {
  const movements = await tx.stockMovement.findMany({
    where: {
      productId: { in: order.items.map((item) => item.productId) },
      reason: { in: ["sale", "return"] },
      note: { contains: order.number },
    },
    select: {
      productId: true,
      type: true,
      reason: true,
      quantity: true,
      note: true,
      batchId: true,
    },
  });

  for (const item of order.items) {
    const own = movements.filter((movement) => movement.productId === item.productId);
    const deducted = own
      .filter((m) => m.type === "out" && noteMatches(m.note, saleNote(order.number)))
      .reduce((sum, m) => sum + Math.abs(m.quantity), 0);
    const returned = own
      .filter((m) => m.type === "in" && noteMatches(m.note, returnNote(order.number)))
      .reduce((sum, m) => sum + m.quantity, 0);

    const toRestore = Math.min(item.quantity, deducted - returned);
    if (toRestore <= 0) continue;

    await createStockMovementInTx(
      tx,
      {
        productId: item.productId,
        type: "in",
        quantity: toRestore,
        reason: "return",
        note: returnNote(order.number),
      },
      actor,
    );

    const saleMovements = own.filter(
      (m) => m.type === "out" && noteMatches(m.note, saleNote(order.number)),
    );
    await restoreConsumedBatches(tx, item.productId, saleMovements, toRestore);
  }
}

// ------------------------------------------------------------
// Pemulihan batch
// ------------------------------------------------------------

/**
 * Format catatan FIFO dari service SCM saat satu mutasi keluar memakan lebih dari
 * satu batch: "... · FIFO 2 batch: BATCH-A (3), BATCH-B (2)". Bila hanya satu
 * batch, mutasi menyimpan `batchId` langsung.
 */
const FIFO_NOTE = /FIFO \d+ batch: (.+)$/;
const FIFO_ENTRY = /^(.+) \((\d+)\)$/;

function parseFifoAllocations(note: string | null): Array<{ batchNumber: string; quantity: number }> {
  const match = note?.match(FIFO_NOTE);
  if (!match) return [];
  return match[1].split(", ").flatMap((entry) => {
    const parsed = entry.trim().match(FIFO_ENTRY);
    return parsed ? [{ batchNumber: parsed[1], quantity: Number(parsed[2]) }] : [];
  });
}

/**
 * Kembalikan `remainingQty` ke batch yang dulu dipakai penjualan pesanan ini,
 * maksimal sebanyak `quantity`. Batch yang sempat habis (`depleted`) aktif lagi;
 * batch yang sudah dimusnahkan/kedaluwarsa (status lain) tidak disentuh.
 * Setiap batch dibatasi kapasitasnya (receivedQty) sehingga tidak bisa melebihi
 * jumlah yang diterima. Sisa yang tidak punya batch asal tetap hanya menambah
 * stok produk, sama seperti perilaku FIFO Tahap 2.
 */
async function restoreConsumedBatches(
  tx: Tx,
  productId: string,
  saleMovements: Array<{ quantity: number; note: string | null; batchId: string | null }>,
  quantity: number,
): Promise<void> {
  const allocations: Array<{ batchId?: string; batchNumber?: string; quantity: number }> = [];
  for (const movement of saleMovements) {
    if (movement.batchId) {
      allocations.push({ batchId: movement.batchId, quantity: Math.abs(movement.quantity) });
    } else {
      allocations.push(...parseFifoAllocations(movement.note));
    }
  }

  let remaining = quantity;
  // Kembalikan dari alokasi terakhir dulu (kebalikan urutan FIFO).
  for (const allocation of allocations.reverse()) {
    if (remaining <= 0) break;

    const batch = await tx.productBatch.findFirst({
      where: allocation.batchId
        ? { id: allocation.batchId, productId }
        : { productId, batchNumber: allocation.batchNumber },
      select: { id: true, receivedQty: true, remainingQty: true, status: true },
    });
    if (!batch || !["active", "depleted"].includes(batch.status)) continue;

    const capacity = Math.max(batch.receivedQty - batch.remainingQty, 0);
    const give = Math.min(allocation.quantity, remaining, capacity);
    if (give <= 0) continue;

    await tx.productBatch.update({
      where: { id: batch.id },
      data: { remainingQty: batch.remainingQty + give, status: "active" },
    });
    remaining -= give;
  }
}
