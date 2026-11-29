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
 * Catatan: stok kembali sebagai mutasi `in`/`return` pada total stok produk tanpa
 * membuat batch baru, sehingga batch asal tidak dipulihkan. Selisih ini sudah
 * ditoleransi FIFO Tahap 2 (stok produk tetap sumber kebenaran).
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
    select: { productId: true, type: true, reason: true, quantity: true, note: true },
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
  }
}
