// Konten terpusat untuk bagian "Keterbatasan dan Pengembangan Lanjut" (konsisten antara UI web & dokumentasi).

export type ItemKeterbatasan = {
  id: string
  judul: string
  deskripsi: string
  label: string
}

export type ItemPengembangan = {
  id: string
  judul: string
  deskripsi: string
  target: string
}

export const KETERBATASAN_SISTEM: ItemKeterbatasan[] = [
  {
    id: 'sensor-suhu',
    judul: 'Belum ada integrasi sensor suhu (IoT / sensor fisik real-time)',
    label: 'Cold-Chain',
    deskripsi:
      'Informasi suhu pada lokasi penyimpanan (Freezer, Chiller, dan Kering) yang ditampilkan di aplikasi saat ini hanya berupa data referensi rentang suhu yang diisi manual, bukan pembacaan suhu aktual secara real-time dari perangkat sensor.',
  },
  {
    id: 'single-store',
    judul: 'Khusus satu toko (Single-Store) & tanpa penagihan SaaS',
    label: 'Cakupan Toko',
    deskripsi:
      'Sistem dirancang khusus untuk operasional satu toko (Toko Asri Frozen Food), bukan platform multi-tenant sungguhan, serta tidak menyediakan paket langganan atau penagihan SaaS.',
  },
  {
    id: 'pembayaran-label',
    judul: 'Pembayaran QRIS / Transfer hanya berupa label metode pembayaran',
    label: 'Pembayaran',
    deskripsi:
      'Pilihan metode bayar Tunai, QRIS, dan Transfer pada kasir maupun pesanan pembeli dicatat sebagai label metode pembayaran tanpa integrasi payment gateway nyata atau verifikasi mutasi otomatis.',
  },
  {
    id: 'poin-tier',
    judul: 'Poin pelanggan hanya terkumpul untuk menentukan tier',
    label: 'Loyalitas CRM',
    deskripsi:
      'Setiap transaksi member otomatis menghitung poin dan menaikkan tier (Reguler, Silver, Gold), namun penukaran poin menjadi diskon atau potongan belanja belum tersedia.',
  },
  {
    id: 'operasional-teknis',
    judul: 'Migrasi database manual & Analitik AI berbasis fallback opsional',
    label: 'Teknis',
    deskripsi:
      'Migration SQL Supabase dijalankan manual oleh pengelola proyek (SQL Editor/CLI). Modul Analitik & AI otomatis memakai analisis rule-based deterministik apabila API key LLM belum dikonfigurasi.',
  },
]

export const PENGEMBANGAN_LANJUT: ItemPengembangan[] = [
  {
    id: 'iot-suhu',
    judul: 'Integrasi sensor suhu real-time & monitoring cold-chain',
    target: 'Prioritas Utama',
    deskripsi:
      'Menghubungkan sensor suhu fisik (IoT) pada unit freezer dan chiller untuk mencatat log suhu otomatis per lokasi penyimpanan serta memicu peringatan dini jika suhu keluar dari batas referensi.',
  },
  {
    id: 'payment-gateway',
    judul: 'Integrasi payment gateway nyata (QRIS dinamis & Virtual Account)',
    target: 'Pembayaran',
    deskripsi:
      'Menghubungkan checkout kasir dan pesanan online pembeli ke payment gateway agar status pembayaran lunas terverifikasi otomatis lewat webhook sebelum stok dipotong.',
  },
  {
    id: 'redeem-poin',
    judul: 'Penukaran poin loyalitas menjadi diskon atau voucher',
    target: 'CRM & Kasir',
    deskripsi:
      'Menambahkan fitur penukaran poin member sebagai potongan transaksi di kasir maupun halaman katalog pembeli dengan pencatatan yang tetap menjaga akurasi laba bersih.',
  },
  {
    id: 'notifikasi-otomatis',
    judul: 'Notifikasi WhatsApp otomatis & pengingat operasional',
    target: 'Operasional Toko',
    deskripsi:
      'Mengirim pembaruan status pesanan pembeli secara otomatis, pengingat restock/PO ke pemasok, serta pengingat tindak lanjut untuk pelanggan Silver/Gold yang mulai tidak aktif.',
  },
  {
    id: 'otomasi-e2e',
    judul: 'Uji end-to-end browser otomatis & CI/CD migrasi',
    target: 'Kualitas Rilis',
    deskripsi:
      'Melengkapi pengujian SQL dan unit test yang sudah ada dengan uji E2E browser otomatis serta alur migrasi database dan deployment terotomatisasi ke Cloudflare Workers.',
  },
]
