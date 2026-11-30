# Kontrak API — Tahap 1–3

Dokumen ini adalah **kontrak resmi** antara frontend dan seluruh modul Tahap 1–4. Jangan mengubah envelope, nama field, atau arti nilai tanpa koordinasi lintas tahap. Bagian 10 mendokumentasikan modul SCM Tahap 2 dan bagian 12 modul CRM & Pesanan Tahap 3; seluruh kontrak Tahap 1 tetap berlaku.

- Base URL lokal: `http://localhost:3000`
- Content-Type request: `application/json`
- Autentikasi: cookie `tasri_session` (JWT httpOnly, `sameSite=lax`, 7 hari)
- Tanggal: ISO 8601 string
- Nominal: integer Rupiah (tanpa desimal)

---

## 1. Envelope Response

### Sukses

```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "pageSize": 10,
    "total": 8,
    "totalPages": 1
  },
  "message": "Opsional."
}
```

- `meta` hanya ada pada endpoint list.
- `message` opsional dan tidak boleh dipakai untuk logika program.

### Gagal

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": {
      "formErrors": [],
      "fieldErrors": {
        "sku": ["SKU minimal 3 karakter."]
      }
    }
  }
}
```

- `details` opsional; untuk Zod berisi hasil `flatten()`.

### Kode error

| HTTP | `error.code` | Arti |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Body bukan JSON / parameter tidak valid |
| 401 | `UNAUTHORIZED` | Belum login, sesi berakhir, kredensial salah, akun nonaktif |
| 403 | `FORBIDDEN` | Role tidak memiliki akses |
| 404 | `NOT_FOUND` | Resource tidak ditemukan |
| 409 | `CONFLICT` | Duplikat SKU/email, aturan bisnis bentrok |
| 422 | `VALIDATION_ERROR` | Validasi Zod gagal |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

### Pagination

Query: `?page=1&pageSize=10`

- `page` default `1`, minimum `1`.
- `pageSize` default `10`, maksimum `100`.
- `meta.totalPages` minimal `1`.

---

## 2. Autentikasi & Otorisasi

| Endpoint | Method | Akses |
| --- | --- | --- |
| `/api/auth/register` | POST | Publik |
| `/api/auth/login` | POST | Publik |
| `/api/auth/logout` | POST | Terautentikasi |
| `/api/auth/me` | GET | Terautentikasi |

Cookie yang dipakai:

```http
Set-Cookie: tasri_session=<jwt>; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800
```

JWT payload:

```json
{
  "sub": "user_id",
  "name": "Asri Wijaya",
  "email": "admin@tokosasri.id",
  "role": "admin",
  "iat": 1730000000,
  "exp": 1730604800
}
```

---

### 2.1 POST `/api/auth/register`

Registrasi publik. Role **selalu** `customer`.

**Body**

```json
{
  "name": "Sinta Maharani",
  "email": "sinta@example.com",
  "password": "Rahasia123",
  "phone": "081234567890"
}
```

- `name`: 2–80 karakter.
- `email`: valid, unik, otomatis lowercase.
- `password`: 8–72 karakter, mengandung huruf dan angka.
- `phone`: opsional, 8–20 karakter angka/`+`/`-`/spasi.

**Response 201** — `UserDTO`, cookie sesi langsung dipasang.

```json
{
  "success": true,
  "data": {
    "id": "cm...",
    "name": "Sinta Maharani",
    "email": "sinta@example.com",
    "phone": "081234567890",
    "role": "customer",
    "isActive": true,
    "createdAt": "2026-11-27T03:00:00.000Z"
  },
  "message": "Registrasi berhasil. Selamat datang!"
}
```

**Error:** `409 CONFLICT` bila email sudah terdaftar; `422` bila validasi gagal.

---

### 2.2 POST `/api/auth/login`

**Body**

```json
{ "email": "admin@tokosasri.id", "password": "Admin123!" }
```

**Response 200** — `UserDTO`, cookie sesi dipasang.

**Error:** `401 UNAUTHORIZED` untuk email/password salah atau akun nonaktif.

---

### 2.3 POST `/api/auth/logout`

Tidak perlu body. Menghapus cookie sesi.

**Response 200**

```json
{ "success": true, "data": { "loggedOut": true }, "message": "Logout berhasil." }
```

---

### 2.4 GET `/api/auth/me`

**Response 200** — `UserDTO` user yang sedang login.

**Error:** `401` bila cookie tidak ada/tidak valid.

---

## 3. Produk

Akses baca/tulis: `admin`, `staff`.

### 3.1 GET `/api/products`

**Query**

| Parameter | Nilai | Keterangan |
| --- | --- | --- |
| `search` | string | Cari nama, SKU, atau deskripsi |
| `category` | `nugget` \| `sosis` \| `dimsum` \| `ikan` \| `daging` \| `kentang` \| `lainnya` | Filter kategori |
| `status` | `active` \| `inactive` \| `all` | Default `all` |
| `page` | integer | Default 1 |
| `pageSize` | integer | Default 10, maks 100 |

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": "cm...",
      "sku": "NGT-001",
      "name": "Nugget Ayam Premium 500g",
      "category": "nugget",
      "description": "Nugget ayam berbumbu...",
      "storageTemperature": -18,
      "shelfLifeDays": 180,
      "costPrice": 28000,
      "sellPrice": 38000,
      "unit": "pack",
      "packSize": 1,
      "stockQty": 48,
      "minStockQty": 12,
      "isActive": true,
      "margin": 26.3,
      "createdAt": "2026-11-20T02:00:00.000Z",
      "updatedAt": "2026-11-20T02:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 10, "total": 8, "totalPages": 1 }
}
```

`margin` dihitung server: `(sellPrice - costPrice) / sellPrice * 100`, satu desimal.

---

### 3.2 POST `/api/products`

**Body**

```json
{
  "sku": "NGT-003",
  "name": "Nugget Ayam Crispy 500g",
  "category": "nugget",
  "description": "Opsional.",
  "storageTemperature": -18,
  "shelfLifeDays": 180,
  "costPrice": 28000,
  "sellPrice": 38000,
  "unit": "pack",
  "packSize": 1,
  "stockQty": 20,
  "minStockQty": 5,
  "isActive": true
}
```

Aturan:

- `sku`: 3–32 karakter, huruf/angka/`-`, otomatis uppercase, unik.
- `name`: 2–120 karakter.
- `category`: salah satu nilai enum.
- `storageTemperature`: -60 s/d 20, boleh `null`.
- `shelfLifeDays`: 1–3650, boleh `null`.
- `costPrice`, `sellPrice`: integer >= 0.
- `unit`: `pcs` \| `pack` \| `karton` \| `kg`.
- `packSize`: integer >= 1 atau `null`.
- `stockQty`, `minStockQty`: integer >= 0.
- `isActive`: boolean, default `true`.

**Response 201** — `ProductDTO`.

**Error:** `409` SKU duplikat, `422` validasi.

---

### 3.3 GET `/api/products/:id`

**Response 200** — `ProductDTO`; `404` bila tidak ada.

### 3.4 PATCH `/api/products/:id`

Body parsial (field mana pun dari create). Contoh:

```json
{ "sellPrice": 40000, "isActive": false }
```

**Response 200** — `ProductDTO` terbaru.

**Error:** `404`, `409` bila SKU baru duplikat, `422`.

### 3.5 DELETE `/api/products/:id`

Soft delete: mengubah `isActive=false`. Tidak menghapus baris.

**Response 200** — `ProductDTO` dengan `isActive: false`.

---

## 4. Transaksi Keuangan

Akses list/create: `admin`, `staff`. Void: `admin` saja.

### 4.1 GET `/api/transactions`

**Query**

| Parameter | Nilai | Keterangan |
| --- | --- | --- |
| `search` | string | Cari kode, keterangan, nama produk |
| `type` | `income` \| `expense` | Filter jenis |
| `category` | `sales` \| `purchase` \| `operational` \| `other` | Filter kategori |
| `from` | `YYYY-MM-DD` | Awal rentang (WIB) |
| `to` | `YYYY-MM-DD` | Akhir rentang (WIB) |
| `page`, `pageSize` | integer | Pagination |

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": "cm...",
      "code": "TRX-20261127-A1B2C3",
      "type": "income",
      "category": "sales",
      "amount": 114000,
      "quantity": 3,
      "unitPrice": 38000,
      "unitCost": 28000,
      "description": "Penjualan Nugget Ayam Premium 500g (3 pack)",
      "occurredAt": "2026-11-27T02:00:00.000Z",
      "source": "manual",
      "status": "posted",
      "externalRef": null,
      "productId": "cm...",
      "product": {
        "id": "cm...",
        "sku": "NGT-001",
        "name": "Nugget Ayam Premium 500g",
        "unit": "pack"
      },
      "createdBy": { "id": "cm...", "name": "Budi Santoso", "role": "staff" },
      "createdAt": "2026-11-27T02:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 10, "total": 1, "totalPages": 1 }
}
```

---

### 4.2 POST `/api/transactions`

#### A. Penjualan (pemasukan)

```json
{
  "type": "income",
  "category": "sales",
  "description": "Penjualan nugget 3 pack",
  "occurredAt": "2026-11-27",
  "productId": "cm...",
  "quantity": 3,
  "unitPrice": 38000
}
```

- `productId`, `quantity`, `unitPrice` wajib.
- `amount` dihitung server: `quantity × unitPrice`.
- `unitCost` diisi otomatis dari `Product.costPrice` (snapshot).
- Produk harus aktif.

#### B. Pengeluaran

```json
{
  "type": "expense",
  "category": "operational",
  "description": "Token listrik cold storage",
  "occurredAt": "2026-11-27",
  "amount": 350000
}
```

- `amount` wajib > 0.
- `category` untuk expense: `purchase`, `operational`, `other`.
- `purchase` tidak boleh bertipe `income`; `sales` tidak boleh bertipe `expense`.

#### C. Pemasukan lain

```json
{
  "type": "income",
  "category": "other",
  "description": "Pendapatan lain-lain",
  "amount": 100000
}
```

**Field opsional:** `source` (`manual` default; `pos`, `scm`, `payment` hanya admin), `externalRef` (maks 120 karakter), `occurredAt` (default sekarang).

**Response 201** — `TransactionDTO`.

**Error:** `404` produk tidak ada, `400` produk nonaktif / data tidak lengkap, `422` validasi.

---

### 4.3 GET `/api/transactions/:id`

**Response 200** — `TransactionDTO`.

### 4.4 PATCH `/api/transactions/:id`

Hanya untuk **void** (admin).

```json
{ "status": "void" }
```

**Response 200** — `TransactionDTO` dengan `status: "void"`.

**Error:** `403` staff, `404` tidak ada, `400` sudah void.

> Transaksi void tetap tersimpan untuk audit, tetapi tidak dihitung pada ringkasan dashboard.

---

## 5. Dashboard

### GET `/api/dashboard/summary`

Akses: `admin`, `staff`.

**Response 200**

```json
{
  "success": true,
  "data": {
    "period": {
      "label": "November 2026",
      "start": "2026-10-31T17:00:00.000Z",
      "end": "2026-11-30T17:00:00.000Z"
    },
    "metrics": {
      "revenue": 4860000,
      "cogs": 3118000,
      "grossProfit": 1742000,
      "expenses": 1875000,
      "netProfit": -133000,
      "grossMargin": 35.8,
      "totalProducts": 8,
      "activeProducts": 8,
      "lowStockProducts": 2,
      "totalUsers": 3,
      "transactionCount": 16
    },
    "salesTrend": [
      { "date": "2026-11-21", "label": "Sab", "revenue": 0, "transactions": 0 }
    ],
    "categoryBreakdown": [
      { "category": "nugget", "products": 2, "stockQty": 74 }
    ],
    "topProducts": [
      {
        "productId": "cm...",
        "name": "Nugget Ayam Premium 500g",
        "sku": "NGT-001",
        "quantity": 8,
        "revenue": 304000
      }
    ],
    "recentTransactions": [],
    "lowStockList": [
      {
        "id": "cm...",
        "sku": "IKN-001",
        "name": "Ikan Dori Fillet 500g",
        "stockQty": 7,
        "minStockQty": 10,
        "unit": "pack"
      }
    ]
  }
}
```

**Definisi metrik:**

- `revenue` = total `income` kategori `sales`, status `posted`, bulan berjalan (WIB).
- `cogs` = Σ(`quantity × unitCost`) penjualan bulan berjalan.
- `grossProfit` = `revenue - cogs`.
- `expenses` = total `expense` status `posted`.
- `netProfit` = `grossProfit + otherIncome - expenses`.
- `grossMargin` = `grossProfit / revenue × 100`.
- `salesTrend` = 7 hari terakhir termasuk hari ini.
- `lowStockList` = produk aktif dengan `stockQty <= minStockQty`.

---

## 6. Pengguna

Akses: `admin` saja.

### 6.1 GET `/api/users`

**Query:** `search`, `role` (`admin`/`staff`/`customer`), `status` (`active`/`inactive`/`all`), `page`, `pageSize`.

**Response 200** — array `UserDTO` + `meta`.

### 6.2 POST `/api/users`

**Body**

```json
{
  "name": "Staff Baru",
  "email": "staff2@tokosasri.id",
  "password": "Staff123!",
  "phone": "081200000000",
  "role": "staff"
}
```

**Response 201** — `UserDTO`. `409` bila email duplikat.

### 6.3 PATCH `/api/users/:id`

Body minimal salah satu:

```json
{ "role": "staff", "isActive": true, "name": "Nama Baru", "phone": "0812..." }
```

Aturan:

- Admin tidak dapat menonaktifkan/menurunkan peran dirinya sendiri.
- Tidak dapat menonaktifkan/menurunkan admin aktif terakhir.
- `phone` kosong tidak mengubah nilai lama (kirim nomor valid untuk mengubah).

**Response 200** — `UserDTO`.

---

## 7. Health Check

### GET `/api/health`

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "app": "Toko Asri Frozen Food",
    "stage": 3,
    "timestamp": "2026-11-29T03:00:00.000Z"
  }
}
```

---

## 8. Matriks Akses Ringkas

| Endpoint | admin | staff | customer |
| --- | :---: | :---: | :---: |
| `POST /api/auth/register` | publik | publik | publik |
| `POST /api/auth/login` | publik | publik | publik |
| `GET /api/auth/me` | ✅ | ✅ | ✅ |
| `GET/POST /api/products` | ✅ | ✅ | ❌ |
| `GET/PATCH/DELETE /api/products/:id` | ✅ | ✅ | ❌ |
| `GET/POST /api/transactions` | ✅ | ✅ | ❌ |
| `PATCH /api/transactions/:id` (void) | ✅ | ❌ | ❌ |
| `GET /api/dashboard/summary` | ✅ | ✅ | ❌ |
| `GET/POST /api/users` | ✅ | ❌ | ❌ |
| `PATCH /api/users/:id` | ✅ | ❌ | ❌ |
| `GET /api/scm/overview` | ✅ | ✅ | ❌ |
| `GET/POST /api/scm/suppliers` | ✅ | ✅ | ❌ |
| `GET/PATCH /api/scm/suppliers/:id` | ✅ | ✅ | ❌ |
| `GET/POST /api/scm/purchase-orders` | ✅ | ✅ | ❌ |
| `GET /api/scm/purchase-orders/:id` | ✅ | ✅ | ❌ |
| `PATCH /api/scm/purchase-orders/:id` (submit) | ✅ | ✅ | ❌ |
| `PATCH /api/scm/purchase-orders/:id` (cancel) | ✅ | ❌ | ❌ |
| `POST /api/scm/purchase-orders/:id/receive` | ✅ | ✅ | ❌ |
| `GET /api/scm/stock`, `/api/scm/stock/:productId` | ✅ | ✅ | ❌ |
| `GET /api/scm/batches` | ✅ | ✅ | ❌ |
| `GET/POST /api/scm/stock-movements` | ✅ | ✅ | ❌ |
| `GET /api/crm/overview` | ✅ | ✅ | ❌ |
| `GET /api/crm/customers`, `GET/PATCH /api/crm/customers/:id` | ✅ | ✅ | ❌ |
| `GET/POST /api/crm/customers/:id/interactions` | ✅ | ✅ | ❌ |
| `PATCH /api/crm/interactions/:id` | ✅ | ✅ | ❌ |
| `GET /api/orders`, `GET /api/orders/:id` | ✅ semua | ✅ semua | ✅ milik sendiri |
| `POST /api/orders` (checkout) | ✅ atas nama pelanggan | ✅ atas nama pelanggan | ✅ untuk diri sendiri |
| `PATCH /api/orders/:id/status` | ✅ semua transisi | ✅ semua transisi | ⚠️ hanya batal, milik sendiri, belum dibayar |
| `GET/POST /api/payments/:orderId` | ✅ | ✅ | ✅ milik sendiri |
| `GET /api/portal/catalog` | ✅ | ✅ | ✅ |
| `GET/POST /api/portal/addresses` | ❌ | ❌ | ✅ milik sendiri |
| `GET /api/health` | publik | publik | publik |

---

## 9. Contoh `curl`

```bash
# Login dan simpan cookie
curl -i -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"admin@tokosasri.id","password":"Admin123!"}' \
  http://localhost:3000/api/auth/login

# List produk
curl -b cookies.txt "http://localhost:3000/api/products?page=1&pageSize=5"

# Buat produk
curl -b cookies.txt -H "Content-Type: application/json" \
  -d '{"sku":"NGT-003","name":"Nugget Baru","category":"nugget","costPrice":25000,"sellPrice":35000,"unit":"pack","stockQty":10,"minStockQty":3,"isActive":true}' \
  http://localhost:3000/api/products

# Ringkasan dashboard
curl -b cookies.txt http://localhost:3000/api/dashboard/summary

# Logout
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

---

## 10. Modul SCM (Tahap 2)

Semua endpoint di bawah memakai cookie sesi yang sama, envelope yang sama, dan akses `admin`/`staff`. Endpoint baca mengembalikan `403` untuk `customer`.

### 10.1 Supplier

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/scm/suppliers` | Query: `search`, `status=active|inactive|all`, `page`, `pageSize` |
| POST | `/api/scm/suppliers` | Buat supplier + tautan produk |
| GET | `/api/scm/suppliers/:id` | Detail supplier |
| PATCH | `/api/scm/suppliers/:id` | Update sebagian; `products` mengganti seluruh tautan |

**Body POST/PATCH**

```json
{
  "name": "PT Frozen Nusantara",
  "contactName": "Hendra",
  "phone": "022-555-0101",
  "email": "sales@frozennusantara.co.id",
  "address": "Jl. Industri Raya No. 18",
  "city": "Bandung",
  "paymentTermDays": 30,
  "leadTimeDays": 2,
  "deliveryDays": ["senin", "kamis"],
  "minimumOrder": 1500000,
  "notes": "Kirim pagi",
  "isActive": true,
  "products": [
    { "productId": "prod_id", "supplierSku": null, "lastPrice": 27500, "isPreferred": true }
  ]
}
```

- `code` dibuat otomatis (`SUP-XXXX`), bukan input.
- Nama supplier duplikat (case-insensitive) ditolak `400`.
- Supplier nonaktif tetap muncul di list, tetapi tidak dapat dipilih saat membuat PO.

**Response 200/201** — `SupplierDTO`.

### 10.2 Purchase Order

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/scm/purchase-orders` | Query: `search`, `status`, `supplierId`, `from`, `to`, `page`, `pageSize` |
| POST | `/api/scm/purchase-orders` | Buat PO (`status: draft|ordered`) |
| GET | `/api/scm/purchase-orders/:id` | Detail + item + riwayat receipt + progress |
| PATCH | `/api/scm/purchase-orders/:id` | `{ "action": "submit" | "cancel" }` |
| POST | `/api/scm/purchase-orders/:id/receive` | Goods receipt |

**Body POST**

```json
{
  "supplierId": "sup_id",
  "status": "ordered",
  "expectedDate": "2026-11-29",
  "shippingCost": 75000,
  "notes": "Kirim pagi",
  "items": [
    { "productId": "prod_id", "quantity": 24, "unitCost": 27500 }
  ]
}
```

Aturan:

- Supplier harus aktif dan produk harus terdaftar pada supplier tersebut.
- Satu produk tidak boleh muncul dua kali dalam satu PO.
- Hanya PO `draft` yang bisa di-`submit`; hanya PO `draft`/`ordered` tanpa receipt yang bisa di-`cancel`.
- `cancel` hanya untuk `admin` (`403` untuk `staff`).
- Total PO = subtotal item + biaya kirim. **Belum** menjadi pengeluaran kas sampai barang diterima.

**Body receive**

```json
{
  "receivedAt": "2026-11-27",
  "notes": "Surat jalan SJ-001",
  "items": [
    {
      "purchaseOrderItemId": "po_item_id",
      "quantity": 24,
      "batchNumber": "NGT-20261127",
      "productionDate": "2026-11-20",
      "expiryDate": "2027-05-20"
    }
  ]
}
```

**Response 201 receive**

```json
{
  "success": true,
  "data": {
    "receipt": { "id": "...", "number": "GR-20261127-6FEB13", "totalValue": 660000, "...": "..." },
    "purchaseOrder": { "id": "...", "status": "partially_received", "...": "..." },
    "financialTransactionCode": "TRX-20261127-D86F9F"
  },
  "message": "Penerimaan GR-20261127-6FEB13 tercatat. Stok dan jurnal pembelian diperbarui."
}
```

Efek satu transaksi database:

1. `Product.stockQty` bertambah.
2. `ProductBatch` dibuat (nomor batch, produksi, expiry, sisa).
3. `StockMovement` tipe `in` alasan `purchase_receipt` dibuat.
4. `GoodsReceipt` + item tersimpan; `receivedQty` item PO bertambah.
5. `FinancialTransaction` `type=expense`, `category=purchase`, `source=scm`, `externalRef=<nomor PO>` dibuat.

Penerimaan boleh sebagian. Status PO menjadi `partially_received` atau `received`.

### 10.3 Stok & Batch

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/scm/stock` | Query: `search`, `category`, `status=all|healthy|low|out`, `page`, `pageSize` |
| GET | `/api/scm/stock/:productId` | `{ stock, batches, movements }` untuk satu produk |
| GET | `/api/scm/batches` | Query: `search`, `productId`, `status=all|active|expiring|expired|depleted` |

Status stok dihitung: `out` bila `stockQty <= 0`, `low` bila `stockQty <= minStockQty`, selain itu `healthy`. Batch `expired` bila `expiryDate < hari ini`, `expiring` bila ≤ 30 hari, `depleted` bila sisa 0.

### 10.4 Mutasi Stok

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/scm/stock-movements` | Query: `search`, `productId`, `type`, `reason`, `from`, `to`, `page`, `pageSize` |
| POST | `/api/scm/stock-movements` | Catat masuk/keluar/adjustment |

**Body POST**

```json
{
  "productId": "prod_id",
  "type": "in",
  "quantity": 10,
  "reason": "manual_in",
  "unitCost": 27500,
  "batchNumber": "BATCH-MANUAL-01",
  "productionDate": "2026-11-20",
  "expiryDate": "2027-05-20",
  "note": "Temuan stok gudang"
}
```

Aturan:

- `in`/`out`: `quantity` harus **positif**; service memberi tanda (out menjadi negatif).
- `adjustment`: `quantity` bertanda `+`/`-`, tidak boleh 0.
- Stok tidak boleh menjadi negatif.
- `reason` tersedia: `manual_in`, `manual_out`, `purchase_receipt`, `sale`, `return`, `damage`, `expired`, `adjustment`, `initial_stock`.
- `reason: "purchase_receipt"` **ditolak** di endpoint manual; penerimaan pembelian wajib lewat PO agar jurnal kas ikut tercatat.
- Untuk `out` tanpa `batchId`, sistem memakai **FIFO expiry terdekat** dan memecah mutasi per batch.
- `quantity` pada response/log bertanda: masuk `+`, keluar `-`.

### 10.5 Ringkasan SCM

`GET /api/scm/overview` → `ScmOverview`:

```json
{
  "metrics": {
    "suppliersTotal": 3,
    "suppliersActive": 2,
    "openPurchaseOrders": 1,
    "purchaseValueThisMonth": 1398000,
    "lowStockProducts": 2,
    "outOfStockProducts": 0,
    "expiringBatches": 2,
    "expiredBatches": 1,
    "totalStockValue": 8450000
  },
  "lowStock": ["StockLevelDTO"],
  "expiring": ["BatchDTO"],
  "recentPurchaseOrders": ["PurchaseOrderDTO"],
  "recentMovements": ["StockMovementDTO"]
}
```

---

## 11. Endpoint yang Dicadangkan untuk Tahap Berikutnya

| Tahap | Rencana endpoint | Status |
| --- | --- | --- |
| 2 | `/api/scm/suppliers`, `/api/scm/purchase-orders`, `/api/scm/stock-movements` | ✅ Tersedia |
| 3 | `/api/crm/**`, `/api/orders/**`, `/api/portal/**`, `/api/payments/:orderId` (placeholder) | ✅ Tersedia (bagian 12) |
| 3 | `/api/crm/loyalty` (poin loyalty) | Tidak dikerjakan — di luar lingkup Tahap 3 final |
| 4 | `/api/payments/webhooks/:provider`, integrasi gateway di `/api/payments/:orderId` | Belum ada (lihat `docs/HANDOFF-STAGE-4.md`) |

Semua endpoint baru **wajib** memakai envelope, kode error, autentikasi, dan pagination yang sama seperti dokumen ini.

---

## 12. Modul CRM & Pesanan (Tahap 3)

Semua endpoint memakai envelope, kode error, cookie sesi, dan pagination yang sama. Kontrak Tahap 1–2 tidak berubah; tambahan bersifat aditif.

**Aturan privasi pelanggan:** untuk role `customer`, kepemilikan data **selalu** diambil dari sesi, bukan dari body/query. Pesanan, pembayaran, atau alamat milik pelanggan lain dibalas `404 NOT_FOUND` (bukan `403`) agar keberadaannya tidak bocor.

### 12.1 Status pesanan

| Status | Label | Arti |
| --- | --- | --- |
| `pending_payment` | Menunggu pembayaran | Pesanan dibuat, stok sudah dikunci |
| `paid` | Sudah dibayar | Jurnal pemasukan ERP dibuat |
| `processing` | Diproses | Disiapkan/dikirim |
| `completed` | Selesai | Diterima pelanggan (status akhir) |
| `cancelled` | Dibatalkan | Stok & batch dikembalikan, jurnal di-void (status akhir) |

```text
pending_payment → paid | cancelled
paid            → processing | cancelled
processing      → completed | cancelled
completed, cancelled → (akhir)
```

Sumber aturan: `ORDER_STATUS_TRANSITIONS` di `lib/constants.ts`. Transisi tidak sah → `409 CONFLICT`.

### 12.2 Pelanggan (admin/staff)

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/crm/customers` | Query: `search`, `type=rumah_tangga|reseller|rutin`, `segment=baru|aktif|repeat_buyer|dormant|vip`, `isActive=true|false`, `page`, `pageSize`. Response `CustomerDTO[]` + `meta` |
| GET | `/api/crm/customers/:id` | `CustomerDetailDTO` (profil, alamat, statistik, 5 pesanan terakhir) |
| PATCH | `/api/crm/customers/:id` | Body `{ "customerType": "reseller", "preferenceNotes": "Pesan rutin tiap Senin" }` |
| GET | `/api/crm/customers/:id/interactions` | Query: `type`, `status`, `page`, `pageSize` |
| POST | `/api/crm/customers/:id/interactions` | Catat keluhan/follow-up (lihat body di bawah) |
| PATCH | `/api/crm/interactions/:id` | Ubah `status` (`open|in_progress|resolved`), `type`, `subject`, `notes`, `followUpAt` |
| GET | `/api/crm/overview` | `CrmOverviewDTO` untuk dashboard CRM |

Akun pelanggan (nama, email, aktif/nonaktif) tetap dikelola modul pengguna Tahap 1. Profil CRM (`CustomerProfile`) dibuat otomatis saat pertama dibutuhkan.

**Body POST interaksi**

```json
{
  "type": "complaint",
  "subject": "Nugget diterima sudah mencair",
  "notes": "Pelanggan minta penggantian.",
  "orderId": "ord_id (opsional, harus milik pelanggan ini)",
  "followUpAt": "2026-12-01T02:00:00.000Z"
}
```

`type`: `complaint | follow_up | inquiry | feedback | other`. `orderId` milik pelanggan lain → `400`.

**`CustomerDTO`**

```json
{
  "id": "user_id",
  "profileId": "profile_id | null",
  "name": "Rina Wulandari",
  "email": "rina@example.com",
  "phone": "081234567890",
  "isActive": true,
  "customerType": "reseller",
  "segment": "repeat_buyer",
  "preferenceNotes": "Pesan rutin tiap Senin",
  "primaryAddress": "CustomerAddressDTO | null",
  "addresses": ["CustomerAddressDTO"],
  "stats": {
    "totalOrders": 3,
    "completedOrders": 2,
    "totalSpent": 865000,
    "firstOrderAt": "2026-10-02T03:00:00.000Z",
    "lastOrderAt": "2026-11-25T03:00:00.000Z",
    "transactionCount": 3
  },
  "createdAt": "…",
  "updatedAt": "…"
}
```

- `stats` hanya menghitung **pesanan sah** (`paid`, `processing`, `completed`).
- `segment` dihitung otomatis (`lib/services/crm/segmentation.ts`): belum belanja & akun ≤ 30 hari → `baru`; pesanan terakhir > 60 hari → `dormant`; belanja ≥ Rp2.000.000 dan ≥ 3 pesanan → `vip`; ≥ 2 pesanan → `repeat_buyer`; 1 pesanan ≤ 30 hari → `baru`; selain itu `aktif`.

**`CrmOverviewDTO`**

```json
{
  "customers": { "total": 6, "segments": { "baru": 1, "aktif": 1, "repeat_buyer": 2, "dormant": 1, "vip": 1 }, "newLast30Days": 2, "buyers": 5, "repeatBuyers": 3, "repeatRate": 60 },
  "orders": { "total": 12, "byStatus": { "pending_payment": 2, "paid": 1, "processing": 1, "completed": 7, "cancelled": 1 }, "revenueThisMonth": 1450000, "averageOrderValue": 215000 },
  "interactions": { "open": 2, "inProgress": 1, "followUpDue": 1 },
  "topCustomers": [{ "id": "…", "name": "…", "email": "…", "customerType": "reseller", "segment": "vip", "totalOrders": 4, "totalSpent": 2300000, "lastOrderAt": "…" }],
  "generatedAt": "…"
}
```

### 12.3 Pesanan

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/orders` | Query: `search` (no. pesanan/nama/email), `status`, `customerId` (diabaikan untuk customer), `from`, `to`, `page`, `pageSize`. Response `OrderListItemDTO[]` + `meta` |
| POST | `/api/orders` | Checkout → `201` + `OrderDTO` berstatus `pending_payment` |
| GET | `/api/orders/:id` | `OrderDTO` lengkap (item, riwayat status) |
| PATCH | `/api/orders/:id/status` | Body `{ "status": "paid", "note": "Transfer BCA" }`; `note` wajib untuk `cancelled` |

**Body checkout**

```json
{
  "customerId": "hanya untuk admin/staff; customer otomatis dari sesi",
  "addressId": "opsional, default alamat utama",
  "notes": "Kirim sore hari",
  "items": [{ "productId": "prod_id", "quantity": 2 }],
  "shippingCost": 10000,
  "discountAmount": 0
}
```

- Harga jual & HPP diambil dari katalog saat checkout (snapshot di `OrderItem`), bukan dari client.
- `shippingCost`/`discountAmount` hanya boleh dikirim admin/staff; customer → `403`. Bila kosong: ongkir flat Rp10.000, gratis untuk subtotal ≥ Rp150.000 atau pelanggan `reseller`; diskon 0.
- Produk yang sama tidak boleh muncul dua kali (`422`). Stok kurang → `400` dengan `details.items` berisi produk yang kurang.
- Stok dikurangi **saat pesanan dibuat** lewat service SCM (FIFO batch, `StockMovement` `out`/`sale`). Pelanggan tanpa alamat → `400`.

**`OrderDTO`**

```json
{
  "id": "ord_id",
  "number": "ORD-20261129-2F0803",
  "status": "pending_payment",
  "subtotal": 85000,
  "shippingCost": 10000,
  "discountAmount": 0,
  "totalAmount": 95000,
  "shippingName": "Rina",
  "shippingPhone": "081234567890",
  "shippingAddress": "Jl. Banjarsari No. 10, Tembalang, Semarang",
  "notes": null,
  "cancelReason": null,
  "placedAt": "…", "paidAt": null, "completedAt": null, "cancelledAt": null,
  "customer": { "id": "…", "name": "…", "email": "…", "phone": "…" },
  "items": [{ "id": "…", "productId": "…", "sku": "NGT-001", "name": "Nugget Ayam Premium 500g", "quantity": 2, "unitPrice": 42500, "unitCost": 31000, "subtotal": 85000 }],
  "history": [{ "id": "…", "fromStatus": null, "toStatus": "pending_payment", "note": "Pesanan dibuat.", "changedBy": null, "createdAt": "…" }],
  "createdBy": null,
  "createdAt": "…", "updatedAt": "…"
}
```

**Efek setiap transisi status**

| Ke status | Efek otomatis (satu transaksi database) |
| --- | --- |
| `paid` | `paidAt` diisi; jurnal `FinancialTransaction` income/sales dibuat sekali (`externalRef` = nomor pesanan, `customerId` terisi) |
| `processing` | — |
| `completed` | `completedAt` diisi; memastikan jurnal ada (tanpa duplikasi) |
| `cancelled` | `cancelledAt` & `cancelReason` diisi; stok kembali (`StockMovement` `in`/`return`) termasuk sisa batch asal; jurnal pesanan di-void |

Setiap perubahan menambah satu `OrderStatusHistory`. Dua permintaan bersamaan atas transisi yang sama → yang kedua `409`.

### 12.4 Pembayaran (placeholder Tahap 4)

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/payments/:orderId` | `OrderPaymentStatusDTO` |
| POST | `/api/payments/:orderId` | Mulai pembayaran online. Tahap 3: selalu `500 INTERNAL_ERROR` "Pembayaran online belum dikonfigurasi" karena payment hook belum didaftarkan |

```json
{
  "orderId": "…",
  "orderNumber": "ORD-20261129-2F0803",
  "orderStatus": "pending_payment",
  "paymentState": "unpaid",
  "amount": 95000,
  "paidAt": null,
  "gatewayConfigured": false,
  "paymentUrl": null
}
```

`paymentState`: `unpaid` (pending_payment), `paid` (paid/processing/completed), `cancelled`.

### 12.5 Portal pelanggan

| Method | Endpoint | Catatan |
| --- | --- | --- |
| GET | `/api/portal/catalog` | Produk aktif. Query: `search`, `category`, `inStock=true`. Response `CatalogProductDTO[]` (tanpa pagination, tanpa HPP) |
| GET | `/api/portal/addresses` | Alamat milik customer yang login |
| POST | `/api/portal/addresses` | Tambah alamat; alamat pertama otomatis utama |

```json
{
  "id": "prod_id", "sku": "NGT-001", "name": "Nugget Ayam Premium 500g", "category": "nugget",
  "description": "…", "storageTemperature": -18, "shelfLifeDays": 180,
  "sellPrice": 42500, "unit": "pack", "packSize": 500,
  "availableQty": 48, "availability": "in_stock"
}
```

`availability`: `out_of_stock` (stok 0), `low_stock` (≤ stok minimum), `in_stock`.

**Body alamat**

```json
{ "label": "Rumah", "recipientName": "Rina", "phone": "081234567890", "addressLine": "Jl. Banjarsari No. 10", "district": "Tembalang", "city": "Semarang", "postalCode": "50275", "notes": "Pagar hijau", "isPrimary": false }
```

### 12.6 Contoh `curl` alur pesanan

```bash
# Login pelanggan
curl -c cust.txt -H "Content-Type: application/json" \
  -d '{"email":"pelanggan@tokosasri.id","password":"Customer123!"}' \
  http://localhost:3000/api/auth/login

# Katalog & checkout
curl -b cust.txt http://localhost:3000/api/portal/catalog
curl -b cust.txt -H "Content-Type: application/json" \
  -d '{"items":[{"productId":"PRODUCT_ID","quantity":2}]}' \
  http://localhost:3000/api/orders

# Admin konfirmasi pembayaran manual
curl -c admin.txt -H "Content-Type: application/json" \
  -d '{"email":"admin@tokosasri.id","password":"Admin123!"}' \
  http://localhost:3000/api/auth/login
curl -b admin.txt -X PATCH -H "Content-Type: application/json" \
  -d '{"status":"paid","note":"Transfer BCA"}' \
  http://localhost:3000/api/orders/ORDER_ID/status
```
