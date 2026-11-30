# HANDOFF NOTE UNTUK ORANG 4 — Pembayaran (Tahap 4)

Dokumen ini ditujukan untuk **Orang 4** yang menyambungkan payment gateway. Tahap 1 (fondasi + ERP), Tahap 2 (SCM), dan Tahap 3 (CRM & pemesanan) sudah selesai. Semuanya menjadi kontrak yang **tidak boleh diubah tanpa koordinasi**.

Baca juga: `docs/API_CONTRACT.md` bagian 12, `docs/STAGE-3-ORDER-FLOW.md`, dan komentar di `lib/services/payments/payment.hook.ts`.

---

## 1. Status yang diterima

| Modul | Status | Branch |
| --- | --- | --- |
| Fondasi, auth/RBAC, produk, jurnal kas, dashboard | ✅ Selesai | `stage-1/foundation-auth-erp` |
| SCM: supplier, PO, goods receipt, stok, batch, mutasi | ✅ Selesai | `stage-2/scm-inventory` |
| CRM: pelanggan, alamat, segmen, interaksi; pesanan & checkout; portal belanja | ✅ Selesai | `stage-3/crm-orders` |
| Pembayaran online (gateway, webhook, invoice/refund) | ⏳ Tahap 4 | buat `stage-4/payments` dari `main` |

Yang **sudah ada** untukmu:

- Pesanan lengkap dengan status `pending_payment` setelah checkout, stok sudah dikunci.
- Konfirmasi pembayaran **manual** oleh staff (tombol "Tandai sudah dibayar") yang otomatis menulis jurnal ERP.
- Kontrak hook pembayaran yang gagal tertutup (`payment.hook.ts`) dan route `GET/POST /api/payments/:orderId`.
- Halaman placeholder `/dashboard/payments` (masih milikmu untuk diisi).

---

## 2. Struktur data

### 2.1 Customer

Pelanggan = `User` dengan `role = "customer"` (Tahap 1). Tahap 3 menambah profil CRM secara aditif.

```prisma
model CustomerProfile {          // 1:1 dengan User, dibuat otomatis saat dibutuhkan
  id              String   @id @default(cuid())
  userId          String   @unique
  customerType    String   @default("rumah_tangga") // rumah_tangga | reseller | rutin
  preferenceNotes String?
  addresses       CustomerAddress[]
}

model CustomerAddress {
  id                String  @id @default(cuid())
  customerProfileId String
  label             String
  recipientName     String
  phone             String
  addressLine       String
  district          String?
  city              String
  postalCode        String?
  notes             String?
  isPrimary         Boolean @default(false)   // tepat satu alamat utama per pelanggan
}

model FinancialTransaction {
  // ...field Tahap 1 tetap
  customerId String?   // Tahap 3: jurnal penjualan pesanan terhubung ke pelanggan
}
```

DTO: `CustomerDTO`, `CustomerDetailDTO`, `CustomerAddressDTO` di `types/domain.ts`. Untuk data pembayaran (nama, email, telepon pelanggan) cukup pakai `OrderDTO.customer`.

### 2.2 Order

```prisma
model Order {
  id              String    @id @default(cuid())
  number          String    @unique          // ORD-YYYYMMDD-XXXXXX → pakai sebagai order_id ke gateway
  customerId      String
  addressId       String?
  status          String    @default("pending_payment")
  subtotal        Int                        // Rupiah, integer
  shippingCost    Int
  discountAmount  Int
  totalAmount     Int                        // = subtotal + shippingCost - discountAmount → nominal tagihan
  shippingName    String?                    // snapshot tujuan kirim
  shippingPhone   String?
  shippingAddress String?
  notes           String?
  cancelReason    String?
  placedAt        DateTime  @default(now())
  paidAt          DateTime?
  completedAt     DateTime?
  cancelledAt     DateTime?
  createdById     String?                    // staff pembuat; null bila dibuat pelanggan
  items           OrderItem[]
  history         OrderStatusHistory[]
}

model OrderItem {          // snapshot harga & HPP saat checkout
  productId   String
  productSku  String
  productName String
  quantity    Int
  unitPrice   Int
  unitCost    Int
  subtotal    Int
  @@unique([orderId, productId])
}

model OrderStatusHistory { // satu baris per perubahan status
  fromStatus  String?      // null untuk status awal
  toStatus    String
  note        String?
  changedById String?
  createdAt   DateTime
}
```

DTO: `OrderDTO` (detail), `OrderListItemDTO` (daftar), `OrderPaymentStatusDTO` (status bayar). Contoh JSON lengkap ada di `docs/API_CONTRACT.md` §12.3–12.4.

---

## 3. Status pesanan & transisi

| Status | Arti | Status pembayaran (`paymentState`) |
| --- | --- | --- |
| `pending_payment` | Pesanan dibuat, stok terkunci, menunggu bayar | `unpaid` |
| `paid` | Pembayaran diterima | `paid` |
| `processing` | Disiapkan/dikirim | `paid` |
| `completed` | Diterima pelanggan (akhir) | `paid` |
| `cancelled` | Dibatalkan (akhir) | `cancelled` |

```text
pending_payment ──paid──► paid ──► processing ──► completed
       │                   │            │
       └───────────────────┴────────────┴──► cancelled (wajib alasan)
```

Sumber aturan: `ORDER_STATUS_TRANSITIONS` (`lib/constants.ts`). Semua perubahan **wajib** lewat:

```ts
import { updateOrderStatus } from "@/lib/services/orders/order.service";

await updateOrderStatus(orderId, { status: "paid", note: "Midtrans settlement TRX-123" }, systemActor);
```

`updateOrderStatus` sudah mengurus semuanya dalam **satu transaksi database**:

| Ke status | Efek otomatis |
| --- | --- |
| `paid` | isi `paidAt`, tulis riwayat, buat **satu** jurnal `FinancialTransaction` (`income`/`sales`, `externalRef` = nomor pesanan, `customerId`) |
| `completed` | isi `completedAt`, pastikan jurnal ada (tidak menggandakan) |
| `cancelled` | isi `cancelledAt` & `cancelReason`, kembalikan stok + sisa batch asal, void jurnal pesanan |

Transisi tidak sah → `409`. Transisi yang sama dari dua request bersamaan → hanya satu yang berhasil, yang lain `409` (aman untuk webhook yang dikirim ulang).

> **Jangan** menulis `Order.status`, `Product.stockQty`, atau `FinancialTransaction` penjualan sendiri. Semua itu sudah ditangani `updateOrderStatus`.

---

## 4. Endpoint yang sudah ada

| Method | Endpoint | Siapa | Fungsi |
| --- | --- | --- | --- |
| POST | `/api/orders` | customer (untuk diri sendiri), admin/staff (atas nama pelanggan) | Checkout → `201` + `OrderDTO` berstatus `pending_payment` |
| GET | `/api/orders/:id` | pemilik / admin / staff | Detail pesanan |
| PATCH | `/api/orders/:id/status` | admin/staff (semua transisi), customer (hanya batal pesanan belum bayar) | Ubah status manual |
| GET | `/api/payments/:orderId` | pemilik / admin / staff | `OrderPaymentStatusDTO` (`paymentState`, `amount`, `paidAt`, `gatewayConfigured`, `paymentUrl`) |
| POST | `/api/payments/:orderId` | pemilik / admin / staff | Mulai pembayaran → memanggil `createPaymentIntent`. **Tahap 3: selalu `500` "belum dikonfigurasi"** |

Body checkout dan contoh response: `docs/API_CONTRACT.md` §12.3.

---

## 5. Titik sambung payment gateway

### 5.1 File yang disiapkan

```text
lib/services/payments/payment.hook.ts           # kontrak PaymentHook + registerPaymentHook()
lib/services/payments/payment-status.service.ts # getOrderPaymentStatus(), startOrderPayment()
app/api/payments/[orderId]/route.ts             # GET status, POST mulai bayar (sudah memanggil hook)
```

### 5.2 Kontrak yang harus kamu implementasikan

```ts
export interface PaymentHook {
  createPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntent>;
  handlePaymentCallback(payload: PaymentCallbackPayload): Promise<PaymentCallbackResult>;
}

// input dari startOrderPayment():
interface PaymentIntentInput {
  orderId: string;
  orderNumber: string;   // kirim sebagai order_id/reference ke gateway
  amount: number;        // = Order.totalAmount, integer Rupiah
  description: string;
  customer: { id: string; name: string; email: string; phone: string | null };
  expiresAt?: string | null;
  returnUrl?: string | null;
}

interface PaymentIntent {
  provider: string; externalId: string; orderNumber: string; amount: number;
  status: "pending"; paymentUrl: string | null; expiresAt: string | null; createdAt: string;
}

interface PaymentCallbackPayload { provider: string; rawBody: string; headers: Record<string, string> }
interface PaymentCallbackResult  { orderNumber: string; orderStatus: OrderStatus; handled: boolean }
```

### 5.3 Langkah implementasi yang disarankan

1. **Buat adapter provider** (mis. `lib/services/payments/midtrans.ts`) yang mengimplementasikan `PaymentHook`. Simpan server key di `.env` (tambahkan contohnya ke `.env.example`, jangan commit secret).
2. **Daftarkan sekali** saat server mulai, mis. di modul yang di-import route pembayaran:
   ```ts
   registerPaymentHook(midtransHook);
   ```
   Setelah itu `POST /api/payments/:orderId` langsung mengembalikan `PaymentIntent` tanpa mengubah route-nya.
3. **Buat route webhook** `app/api/payments/webhooks/[provider]/route.ts`:
   - Route ini **publik** (tanpa `requireApiUser`), tetapi WAJIB memverifikasi tanda tangan/secret provider dari `rawBody` + header **sebelum** mempercayai isinya.
   - Teruskan ke `handlePaymentCallback({ provider, rawBody, headers })`, lalu balas sesuai yang diminta provider.
4. **Di `handlePaymentCallback`** (urut):
   1. Verifikasi tanda tangan. Gagal → tolak, jangan ubah apa pun.
   2. Cari pesanan lewat `orderNumber` (`prisma.order.findUnique({ where: { number } })`).
   3. Cocokkan `amount` dengan `totalAmount`. Beda → tolak & catat.
   4. **Idempoten:** jika status sudah sesuai (mis. sudah `paid`), kembalikan `handled: false` tanpa efek samping.
   5. `paid`/settlement → `updateOrderStatus(id, { status: "paid", note }, systemActor)`.
      `failed`/`expired` saat masih `pending_payment` → `updateOrderStatus(id, { status: "cancelled", note: "Pembayaran kedaluwarsa" }, systemActor)` agar **stok kembali**.
5. **Akun sistem:** `systemActor` harus `User` nyata (ID-nya dicatat di riwayat status, mutasi stok, dan jurnal). Saran: buat user admin khusus, mis. `system-payment@tokosasri.id` (nonaktif untuk login), lewat seed.
6. **UI:** ganti placeholder `/dashboard/payments` (daftar transaksi pembayaran/rekonsiliasi), lalu tambahkan tombol **Bayar sekarang** di `app/portal/orders/[id]/page.tsx` (kartu Pembayaran) yang memanggil `POST /api/payments/:orderId` dan membuka `paymentUrl`. Kartu itu sudah membaca `gatewayConfigured`.

### 5.4 Hal yang perlu diputuskan di Tahap 4

- **Kedaluwarsa pesanan:** stok dikunci sejak checkout. Pesanan `pending_payment` yang tidak dibayar harus dibatalkan (via callback `expired` atau job terjadwal) agar stok kembali.
- **Refund:** pembatalan pesanan yang sudah `paid` saat ini hanya mem-void jurnal dan mengembalikan stok. Pengembalian dana ke pelanggan adalah tanggung jawab modul pembayaran.
- **Riwayat transaksi gateway:** bila perlu menyimpan `externalId`, status mentah, dan payload, tambahkan model baru secara aditif (mis. `PaymentTransaction` dengan `orderId`). Jangan menambah kolom wajib ke `Order`.
- **Konfirmasi manual tetap ada:** tombol "Tandai sudah dibayar" untuk transfer/tunai tetap berguna; keduanya memakai `updateOrderStatus` yang sama sehingga tidak bentrok.

---

## 6. Kontrak yang tidak boleh dilanggar

1. Envelope API `{ success, data, meta?, message? }` / `{ success: false, error }` dan kode error yang sama.
2. Nominal integer Rupiah; tanggal ISO 8601; DTO di `types/domain.ts`.
3. Semua perubahan status pesanan lewat `updateOrderStatus` (jurnal, stok, riwayat).
4. Jangan membuat jurnal penjualan kedua untuk pesanan yang sama (`externalRef` = nomor pesanan sudah dipakai).
5. Untuk customer, kepemilikan selalu dari sesi; data milik pelanggan lain dibalas `404`.
6. Schema hanya aditif; jangan hapus/rename field Tahap 1–3.
7. Webhook tanpa verifikasi tanda tangan **tidak boleh** bisa menandai pesanan lunas.

---

## 7. Data demo Tahap 3

| Data | Keterangan |
| --- | --- |
| 5 pelanggan `seed-*@tokosasri.id` | Campuran rumah tangga, reseller, pelanggan rutin; sandi `Customer123!` |
| Pesanan `SEED-ORD-*` | Beragam status untuk menguji daftar, segmen, dan statistik |
| Interaksi | Contoh keluhan & follow-up |
| `pelanggan@tokosasri.id` | Pelanggan utama untuk uji checkout dari portal |

Reset data: `npm run db:reset`.

---

## 8. Verifikasi sebelum push

```bash
npm run typecheck
npm run build
npm run db:reset
npm start
```

- [ ] `docs/STAGE-3-CHECKLIST.md` tetap lulus (terutama bagian C–G).
- [ ] Callback dengan tanda tangan salah ditolak dan status pesanan tidak berubah.
- [ ] Callback `paid` yang dikirim dua kali hanya membuat satu jurnal.
- [ ] Callback `expired` mengembalikan stok dan batch.
- [ ] Nominal callback yang tidak sama dengan `totalAmount` ditolak.
