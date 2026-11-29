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

### Batasan yang diketahui

Stok yang dikembalikan masuk ke total stok produk **tanpa membuat batch**, jadi batch asal
tidak dipulihkan. Selisih ini sudah ditoleransi FIFO Tahap 2 (stok produk tetap sumber
kebenaran), tetapi laporan batch & expiry tidak ikut bertambah.
