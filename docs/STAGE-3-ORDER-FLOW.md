# Alur Pesanan — Tahap 3

Dokumen ini menjelaskan keputusan logika pesanan (`lib/services/orders/**`). Dibaca bersama
`docs/HANDOFF-STAGE-3.md` dan `docs/API_CONTRACT.md`.

## 1. Checkout

`checkoutOrder(input, actor)` membuat `Order` + `OrderItem` + riwayat status awal dalam **satu
transaksi database**. Harga jual dan HPP diambil dari katalog saat checkout (snapshot di
`OrderItem`), ongkir dihitung server (`calculateShippingCost`), dan stok divalidasi sebelum
pesanan dibuat. Customer hanya boleh memesan untuk dirinya sendiri dan tidak boleh menentukan
ongkir/diskon; staff/admin boleh.

## 2. Kapan stok dikurangi

**Stok dikurangi saat pesanan DIBUAT (`pending_payment`), bukan saat dibayar.**

- Barang beku stoknya terbatas; pesanan yang belum dibayar tetap harus mengunci barang agar
  tidak terjual ganda ke pelanggan lain.
- Pengurangan terjadi di transaksi yang sama dengan pembuatan pesanan. Bila stok tidak cukup
  (termasuk bentrok dengan pesanan lain), seluruh pesanan gagal dan tidak ada yang tersimpan.
- **Stok dikembalikan saat pesanan dibatalkan** (dari status apa pun sebelum `completed`).
- Konsekuensi untuk Tahap 4: pesanan `pending_payment` yang kedaluwarsa harus dibatalkan
  (`cancelled`) supaya stoknya kembali.

### Aturan wajib

- Semua mutasi stok lewat `createStockMovementInTx` (service SCM): FIFO batch, tolak stok
  negatif, dan selalu meninggalkan `StockMovement`. **Dilarang menulis `Product.stockQty`
  langsung.**
- `createStockMovementInTx` adalah versi `createStockMovement` yang berjalan di transaksi
  pemanggil (logika identik; `createStockMovement` kini hanya membungkusnya). Diperlukan
  karena SQLite hanya punya satu penulis, sehingga transaksi bersarang akan menggantung.

### Jejak di `StockMovement`

| Kejadian | type | reason | note |
| --- | --- | --- | --- |
| Pesanan dibuat | `out` | `sale` | `Pesanan <nomor>` |
| Pesanan dibatalkan | `in` | `return` | `Pembatalan pesanan <nomor>` |

Pengembalian dihitung dari mutasi nyata (keluar dikurangi yang sudah dikembalikan), sehingga
idempoten dan tidak menambah stok untuk pesanan yang tidak pernah mengurangi stok (mis. data
seed).

### Pemulihan batch

Saat pembatalan, sisa (`remainingQty`) **batch asal** ikut dipulihkan. Alokasi dibaca dari
mutasi penjualan pesanan: `batchId` bila satu batch, atau catatan FIFO
(`FIFO 2 batch: A (27), B (1)`) bila lebih dari satu. Pengembalian berjalan dengan urutan
terbalik, dibatasi `receivedQty`, dan batch `depleted` aktif kembali. Batch yang sudah
kedaluwarsa/dimusnahkan tidak disentuh; sisanya hanya menambah stok produk. Hasilnya, total
stok produk = total sisa batch (diverifikasi di uji E2E, termasuk pesanan lintas dua batch).

## 3. Transisi status & riwayat

`updateOrderStatus(id, { status, note }, actor)`:

```text
pending_payment → paid | cancelled
paid            → processing | cancelled
processing      → completed | cancelled
completed, cancelled → (status akhir)
```

- Aturan sumber tunggal: `ORDER_STATUS_TRANSITIONS` (`lib/constants.ts`). Transisi tidak sah →
  `409 CONFLICT`.
- Setiap perubahan menulis satu baris `OrderStatusHistory` (dari, ke, catatan, pelaku) di
  transaksi yang sama. Riwayat awal (`null → pending_payment`) ditulis saat checkout.
- Pembatalan wajib beralasan (`cancelReason`), mengisi `cancelledAt`, dan mengembalikan stok.
- `paid` mengisi `paidAt`, `completed` mengisi `completedAt`.
- Hak akses: staff/admin untuk semua transisi. Customer hanya boleh membatalkan pesanan
  **miliknya sendiri** yang masih `pending_payment`; pesanan orang lain terlihat sebagai 404.
  Urutan cek: transisi lain dari customer → 403, transisi tidak sah (mis. batal ulang) → 409,
  batal pesanan yang sudah dibayar → 403 (harus lewat toko).
- Perubahan memakai pengecekan status asal (optimistic), jadi dua permintaan bersamaan tidak
  bisa memproses transisi yang sama dua kali (yang kedua ditolak 409).

## 4. Sinkronisasi ke jurnal ERP

Implementasi: `lib/services/orders/order-ledger.ts`, dipanggil dari `updateOrderStatus`.

| Status baru | Jurnal (`FinancialTransaction`) |
| --- | --- |
| `paid` | dibuat: `income` / `sales`, `amount` = `totalAmount`, `customerId`, `externalRef` = nomor pesanan |
| `completed` | memastikan ada (tidak membuat baru bila sudah ada) |
| `cancelled` | baris pesanan itu ditandai `void` (tidak dihapus) |

- **Tanpa duplikasi:** sebelum membuat, dicari baris `externalRef = nomor pesanan` (`income`,
  `sales`). Bila ada, tidak dibuat lagi.
- `source` = `manual` (mengikuti `docs/HANDOFF-STAGE-3.md`; `externalRef` yang menandai asalnya).
  Tahap 4 **tidak boleh** membuat jurnal penjualan kedua untuk pesanan yang sama: cukup memanggil
  `updateOrderStatus(..., "paid")`.
- Satu baris per pesanan. Agar HPP dashboard Tahap 1 benar (`quantity × unitCost`), baris ini
  memakai `quantity` = total unit dan `unitCost` = HPP rata-rata tertimbang (dibulatkan; selisih
  maksimal beberapa rupiah per pesanan). Karena tidak ada `productId`, pesanan tidak muncul di
  "produk terlaris" dashboard.
- Pembatalan pesanan berbayar hanya mem-void jurnal; pengembalian dana ke pelanggan menjadi
  urusan modul pembayaran (Tahap 4).

## 5. Titik sambung pembayaran (Tahap 4)

`lib/services/payments/payment.hook.ts` hanya berisi kontrak: `createPaymentIntent` dan
`handlePaymentCallback`, plus `registerPaymentHook(hook)` untuk memasang provider. Bawaan Tahap 3
**gagal tertutup** (melempar error, tidak pernah mengubah pesanan) supaya webhook tanpa
verifikasi tidak bisa menandai pesanan lunas.

Yang harus dilakukan implementasi Tahap 4 ada di komentar header file itu. Ringkasnya:
verifikasi tanda tangan provider lebih dulu, cocokkan nominal, idempoten terhadap callback
ulang, lalu ubah status lewat `updateOrderStatus` (`paid`; `cancelled` untuk gagal/kedaluwarsa)
dengan akun sistem yang nyata. Jurnal ERP dan pengembalian stok sudah ditangani di sana.
