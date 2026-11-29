# Checklist Pengujian Tahap 3 — CRM & Pemesanan

Gunakan checklist ini sebelum menyerahkan Tahap 3 atau memulai Tahap 4. Jalankan dari branch `stage-3/crm-orders` (atau `main` setelah merge).

Fokus pengujian: **Tahap 1 dan 2 tidak boleh rusak**, lalu alur end-to-end **katalog → keranjang → checkout → stok & mutasi SCM → admin ubah status → jurnal ERP → riwayat pelanggan → pembatalan mengembalikan stok**.

Akun demo (dari seed):

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Admin | `admin@tokosasri.id` | `Admin123!` |
| Staff | `staff@tokosasri.id` | `Staff123!` |
| Pelanggan utama | `pelanggan@tokosasri.id` | `Customer123!` |
| Pelanggan demo CRM | `seed-rina@`, `seed-ela@`, `seed-dedi@`, `seed-maya@`, `seed-hendra@tokosasri.id` | `Customer123!` |

> Tip: buka admin dan pelanggan di dua browser berbeda (atau satu jendela biasa + satu jendela penyamaran) agar sesi tidak saling menimpa.

---

## A. Persiapan & Regresi Tahap 1–2

- [ ] `npm install` selesai tanpa error.
- [ ] `.env` berisi `AUTH_SECRET` minimal 32 karakter dan `DATABASE_URL="file:./dev.db"`.
- [ ] `npm run db:reset` selesai: schema diterapkan dan seed Tahap 1–3 terisi (5 pelanggan `seed-*`, pesanan `SEED-ORD-*`).
- [ ] `npm run typecheck` lulus tanpa error.
- [ ] `npm run build` lulus tanpa error.
- [ ] `npm start` berjalan dan `/api/health` mengembalikan `stage: 3`.
- [ ] Login admin, staff, dan pelanggan berhasil.
- [ ] Halaman Tahap 1 terbuka tanpa error: `/dashboard`, `/dashboard/products`, `/dashboard/transactions`, `/dashboard/users`.
- [ ] Halaman Tahap 2 terbuka tanpa error: `/dashboard/scm` beserta Supplier, Purchase Order, Stok, Batch, Mutasi.
- [ ] Form transaksi manual Tahap 1 tetap **tidak** mengurangi stok (perilaku lama tidak berubah).
- [ ] Penerimaan PO Tahap 2 tetap menambah stok, batch, mutasi, dan jurnal pembelian.

---

## B. Navigasi & Hak Akses

- [ ] Menu **CRM** di sidebar membuka ringkasan CRM dengan tab Ringkasan, Pelanggan, Pesanan.
- [ ] Header portal pelanggan menampilkan menu **Beranda, Belanja, Pesanan saya**.
- [ ] Pelanggan membuka `/dashboard/crm` → diarahkan ke `/portal`.
- [ ] Admin/staff membuka `/portal/catalog` → diarahkan ke `/dashboard`.
- [ ] Pelanggan `GET /api/crm/customers` dan `GET /api/crm/overview` → `403`.
- [ ] Pelanggan membuka pesanan milik pelanggan lain (`/portal/orders/<id>` atau `GET /api/orders/<id>`) → `404`.
- [ ] Pelanggan `GET /api/orders?customerId=<id lain>` tetap hanya menampilkan pesanannya sendiri.

---

## C. Katalog, Keranjang & Checkout (pelanggan)

1. Login sebagai `pelanggan@tokosasri.id`, buka **Belanja** (`/portal/catalog`).
   - [ ] Produk aktif tampil dengan label **Tersedia / Stok terbatas / Habis** dan jumlah stok.
   - [ ] Filter kategori dan pencarian berfungsi.
   - [ ] Produk habis tidak bisa ditambahkan; jumlah di keranjang tidak bisa melebihi stok.
2. Catat stok awal satu produk (mis. **Nugget Ayam Premium 500g**) di `/dashboard/scm/stock` (sebagai admin).
3. Tambahkan 2 unit produk itu ke keranjang.
   - [ ] Subtotal, estimasi ongkir, dan total terhitung. Ongkir Rp10.000, gratis bila subtotal ≥ Rp150.000.
   - [ ] Keranjang tetap ada setelah halaman dimuat ulang.
4. Bila belum punya alamat, isi form **Tambah alamat** (alamat pertama otomatis jadi alamat utama).
   - [ ] Nomor HP/kode pos tidak valid menampilkan pesan per kolom.
5. Klik **Buat pesanan**.
   - [ ] Diarahkan ke detail pesanan dengan notifikasi "Pesanan berhasil dibuat".
   - [ ] Nomor pesanan berformat `ORD-YYYYMMDD-XXXXXX`, status **Menunggu pembayaran**.
   - [ ] Keranjang kosong kembali.
6. Uji validasi:
   - [ ] Jumlah melebihi stok (mis. lewat `curl`) → `400` "Stok tidak mencukupi" dengan rincian produk.
   - [ ] Pelanggan mengirim `shippingCost`/`discountAmount` → `403`.
   - [ ] Pelanggan mengirim `customerId` orang lain → pesanan tetap dibuat atas namanya sendiri.

---

## D. Stok & Mutasi SCM

- [ ] Di `/dashboard/scm/stock`, stok produk berkurang tepat 2 dari stok awal.
- [ ] Di `/dashboard/scm/stock-movements`, ada mutasi **Keluar / Penjualan** dengan catatan `Pesanan ORD-…`.
- [ ] Bila pesanan mengambil dari lebih dari satu batch, catatan mutasi berisi `FIFO n batch: …` dan batch kedaluwarsa terdekat terpakai lebih dulu.
- [ ] Di `/dashboard/scm/batches`, sisa batch berkurang sesuai jumlah pesanan.
- [ ] Stok tidak pernah negatif.

---

## E. Pengelolaan Pesanan (admin/staff)

1. Buka **CRM → Pesanan** (`/dashboard/crm/orders`).
   - [ ] Pesanan baru tampil paling atas; tab status, pencarian nomor/nama/email, dan filter tanggal berfungsi.
2. Buka detail pesanan.
   - [ ] Item, harga, HPP, ongkir, total, alamat kirim, data pelanggan, dan riwayat status tampil.
3. Ubah status berurutan dengan tombol di panel **Ubah status**:
   - [ ] **Tandai sudah dibayar** → status `Sudah dibayar`, waktu bayar terisi.
   - [ ] **Proses pesanan** → `Diproses`.
   - [ ] **Tandai selesai** → `Selesai`; panel menampilkan "status akhir".
   - [ ] Setiap langkah menambah baris riwayat status lengkap dengan nama staff & catatan.
4. Jurnal ERP:
   - [ ] Di `/dashboard/transactions` ada **tepat satu** pemasukan penjualan senilai total pesanan, ber-referensi nomor pesanan.
   - [ ] Dashboard `/dashboard` ikut menghitung omzet dan HPP pesanan.
5. Validasi:
   - [ ] Lompat status tidak sah (mis. `pending_payment` → `completed` lewat `curl`) → `409`.
   - [ ] Batal tanpa alasan → `422`.
   - [ ] Pesanan `completed` tidak bisa dibatalkan → `409`.

---

## F. Riwayat Pelanggan

- [ ] Di portal **Pesanan saya**, pesanan tampil dengan status terbaru tanpa perlu login ulang.
- [ ] Detail pesanan menampilkan **Lacak status** (urutan riwayat) dan status pembayaran **Lunas** setelah dibayar.
- [ ] Filter status di **Pesanan saya** berfungsi.

---

## G. Pembatalan Mengembalikan Stok

1. Sebagai pelanggan, buat pesanan baru 3 unit produk lain. Catat stoknya sebelum & sesudah checkout.
2. Di detail pesanan portal, klik **Batalkan pesanan**, pilih alasan, lalu konfirmasi.
   - [ ] Status menjadi **Dibatalkan** dan alasan tampil.
   - [ ] Stok produk kembali ke angka sebelum checkout.
   - [ ] Mutasi **Masuk / Retur** bercatatan `Pembatalan pesanan ORD-…` tercatat.
   - [ ] Sisa batch di `/dashboard/scm/batches` kembali seperti semula (batch yang sempat habis aktif lagi).
   - [ ] Membatalkan lagi pesanan yang sama ditolak (`409`) dan stok tidak bertambah dua kali.
3. Pembatalan setelah dibayar (admin):
   - [ ] Pelanggan tidak bisa membatalkan pesanan yang sudah dibayar (`403`, diminta menghubungi toko).
   - [ ] Admin membatalkan pesanan `paid` dengan alasan → stok & batch kembali, jurnal pemasukannya berstatus **void**.

---

## H. Data Pelanggan & Layanan (admin/staff)

- [ ] **CRM → Pelanggan** menampilkan pelanggan beserta tipe, segmen, alamat utama, jumlah transaksi, total belanja, dan tanggal belanja terakhir.
- [ ] Filter tipe, segmen, status akun, dan pencarian berfungsi.
- [ ] Total belanja hanya menghitung pesanan sah (dibayar/diproses/selesai); pesanan batal & belum bayar tidak dihitung.
- [ ] Detail pelanggan menampilkan kontak, alamat pengiriman, riwayat pesanan, dan statistik.
- [ ] Ubah **tipe pelanggan** menjadi `Reseller` + catatan preferensi → tersimpan. Checkout pelanggan reseller berikutnya gratis ongkir.
- [ ] Tambah catatan **Keluhan** terkait pesanan + jadwal follow-up → tampil di daftar dengan status **Terbuka**.
- [ ] Tombol **Tangani** → `Sedang ditangani`; **Tandai selesai** → `Selesai` beserta waktunya; **Buka kembali** berfungsi.
- [ ] Follow-up yang jadwalnya lewat ditandai **jatuh tempo** dan dihitung di ringkasan CRM.

---

## I. Ringkasan CRM

- [ ] `/dashboard/crm` menampilkan pelanggan aktif & baru 30 hari, persentase repeat buyer, omzet bulan ini, dan interaksi yang perlu ditindaklanjuti.
- [ ] Grafik **Pesanan per status** sesuai jumlah di daftar pesanan; klik status membuka daftar terfilter.
- [ ] Distribusi **Segmen pelanggan** tampil; klik segmen membuka daftar pelanggan terfilter.
- [ ] Tabel **Pelanggan teratas** urut berdasarkan total belanja.

---

## J. Placeholder Pembayaran (untuk Tahap 4)

- [ ] `GET /api/payments/<orderId>` → `paymentState` `unpaid`/`paid`/`cancelled` sesuai status pesanan, `gatewayConfigured: false`.
- [ ] `POST /api/payments/<orderId>` → `500` "Pembayaran online belum dikonfigurasi" (gagal tertutup, status pesanan tidak berubah).
- [ ] Detail pesanan admin & portal menampilkan info bahwa pembayaran online hadir di Tahap 4.

---

## K. Uji Otomatis yang Sudah Dijalankan

Saat pengembangan, alur di atas diuji otomatis lewat HTTP terhadap server produksi (`next build` + `next start`) dengan database SQLite hasil seed:

| Kelompok | Jumlah cek | Hasil |
| --- | ---: | --- |
| Login, katalog, alamat, checkout & validasi | 17 | ✅ |
| Stok berkurang & mutasi SCM tercatat | 2 | ✅ |
| Riwayat pelanggan, keamanan data, pembayaran placeholder | 10 | ✅ |
| Transisi status admin, jurnal ERP, riwayat terupdate | 9 | ✅ |
| Pembatalan (pelanggan & admin), stok, batch, void jurnal | 8 | ✅ |
| Endpoint CRM (overview, pelanggan, interaksi, pesanan oleh staff) | 15 | ✅ |
| Render 24 halaman Tahap 1–3 (admin & pelanggan) + 404 & redirect | 27 | ✅ |
| **Total** | **88** | **88 lulus** |

Tambahan: uji pesanan lintas dua batch (FIFO) lalu dibatalkan → sisa kedua batch kembali persis seperti semula; di akhir pengujian tidak ada stok negatif dan total stok produk = total sisa batch.

Bug yang ditemukan dan diperbaiki dari pengujian ini:

1. `fix(orders)`: pembatalan tidak memulihkan sisa batch asal (stok produk ≠ total batch).
2. `fix(orders)`: pelanggan yang membatalkan ulang pesanan berstatus akhir mendapat `403` dengan pesan menyesatkan; kini `409`.
3. `fix(api)`: `/api/health` masih melaporkan `stage: 2`.
