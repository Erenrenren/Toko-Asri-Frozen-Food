# Design system Toko Asri

Aplikasi internal ERP/SCM/CRM di balik login, jadi tampilannya mengutamakan **keterbacaan angka, kecepatan kerja, dan kenyamanan layar sentuh**, dengan nuansa "frozen fresh": biru sky yang bersih, navy dingin, dan aksen mint. Seluruh perubahan desain hanya menyentuh lapisan tampilan; logika bisnis, database, RPC, dan hak akses per peran tidak berubah.

## Token (`src/app/globals.css`, blok `@theme`)

| Token | Nilai / fungsi |
|---|---|
| `brand-50…950` | Biru sky (sama dengan palet awal, disempurnakan dengan 950). Warna aksi utama = `brand-700`. |
| `ink-700…950` | Navy dingin (lama) untuk intro dan hero. |
| `navy-600`, `navy-800` | `#0c4a6e` / `#062a40`: sidebar, panel brand login, KPI utama, tab aktif, bilah keranjang. |
| `ice` | Latar halaman `#eef5f9` (es kebiruan; kartu putih lebih menonjol di atasnya). |
| `mint-50/100/600/700` | Aksen positif (laba, sukses, kembalian). |
| `slate-500`, `slate-400` | Dioverride sedikit lebih gelap agar teks redup lolos kontras WCAG AA (≥ 4,5:1) di atas latar es dan putih. |
| `--radius-card` | `1.25rem` (kartu dan tabel `rounded-[1.25rem]`, tombol & input `rounded-2xl`). |
| `shadow-card`, `shadow-pop`, `shadow-glow`, `shadow-float` | Bayangan kartu, kartu terangkat (hover/popup), cincin fokus input, dan elemen mengambang (bilah keranjang, lembar bawah). |
| Font | **Plus Jakarta Sans** (`next/font`, di-host sendiri saat build) + Geist Mono untuk kode batch/nomor. |

Hierarki tipografi: judul halaman `text-2xl/[1.7rem] font-bold tracking-tight`; judul bagian `text-lg font-bold`; isi `text-sm`; keterangan `text-xs text-slate-500`; angka memakai kelas `tabular`.

## Komponen

| Berkas | Isi |
|---|---|
| `src/components/ui.tsx` | `Card`, `Table`, `Field`, `Banner`, `PageHeader`, `Badge` (nada: netral/info/sukses/peringatan/bahaya/emas), `LencanaTier`, `EmptyState`, `BarisKosong`, `Skeleton`, `KpiCard`, `Stat`, `pilCls`, kelas tombol (`btnCls`, `btnSoftCls`, `btnGhostCls`, `btnDangerCls`, `btnWaCls`), `inputCls`. |
| `src/components/shell/app-shell.tsx` | Sidebar yang dapat diciutkan (status disimpan di `localStorage`), indikator halaman aktif, header nama + peran, drawer mobile (Esc menutup, scroll latar dikunci), tautan "Lewati ke konten". |
| `src/lib/nav.ts` | `itemAktif`, `kelompokMenu`, `inisial`, `perluIntro` (diuji unit). Pengelompokan hanya tampilan; hak akses tetap di `src/lib/roles.ts`. |
| `src/components/logo.tsx` | Logo (kristal es + wordmark). |
| `src/components/grafik.tsx` | SVG buatan sendiri, tanpa pustaka: `GrafikHarian` (batang), `GrafikArea` (dua seri, kolom sorot hover/fokus), `Donat` (porsi per kategori, legenda dengan persen + rupiah), `Sparkline` (di `KpiCard`). Geometri di `src/lib/grafik.ts` (diuji unit). |
| `src/components/pilih-wilayah.tsx` | Dropdown berantai kecamatan → kelurahan Kota Semarang (`src/lib/wilayah.ts`). |
| `src/components/tren.tsx`, `perlu-tindakan.tsx`, `skeletons.tsx` | Chip tren, panel "Perlu tindakan", kerangka pemuatan (`loading.tsx` di `(app)/` dan `kasir/`). |

Ikon: **lucide-react**, ukuran `size-4` (inline) / `size-5` (menu, KPI) / `size-6` (empty state), `strokeWidth` bawaan, selalu `aria-hidden` bila dekoratif.

## Aturan UI/UX (redesign final)

- **Target sentuh ≥ 44 px**: semua tombol (`min-h-11`), stepper jumlah `size-11`, tab dan chip `min-h-11`, input `min-h-12`.
- **Kontras ≥ 4,5:1**: tombol utama gradasi `brand-700 → brand-800` dengan teks putih; teks keterangan minimal `slate-600` di atas putih.
- **Teks minimal 12 px** (`text-xs`); tidak ada lagi `text-[10px]`/`text-[11px]` di halaman pembeli.
- **Status = kata + warna**: `Badge` selalu berisi teks; pelacak pesanan memakai ikon + label; legenda donat memakai persen.
- **Galat di bawah kolom**: `Field` menerima `galat` (ditampilkan dengan `role="alert"`) dan `petunjuk`.
- **Data seragam lewat dropdown**: satuan (`SATUAN_PRODUK`), kategori (`KATEGORI_PRODUK`), kecamatan/kelurahan, slot waktu (`SLOT_WAKTU`), kode batch otomatis `B-YYYYMMDD-NNN` (`src/lib/kode-batch.ts`). Server memvalidasi ulang setiap pilihan.
- **Pilihan berbentuk kartu radio** (checkout): `<input type="radio" class="sr-only">` di dalam `<label>`, fokus terlihat lewat `focus-within:shadow-glow`.
- **Konfirmasi tindakan berisiko** (keluar akun) memakai `<dialog>` bawaan: fokus terkunci, Esc menutup.

## Alur pembeli

`/login` · `/daftar` (wilayah dropdown, meteran sandi) → `/toko` (kategori, kartu tanpa SKU, keranjang tersimpan di `localStorage`, bilah keranjang mengambang, navigasi bawah di HP) → `/toko/produk/[id]` → `/toko/keranjang` (langkah 1 dari 2) → `/toko/pesanan/[id]/bayar` (langkah 2 dari 2, instruksi QRIS/transfer; konfirmasi manual staf) → `/toko/pesanan` (tab, pelacak, kode ambil, chat WA bila `NEXT_PUBLIC_WA_TOKO` diisi, pesan lagi) → `/toko/akun` (tier, poin, keluar dengan konfirmasi).

## Aturan gerak

Gerak dipakai **hanya bila punya tujuan** dan tidak serentak:

- **Opening login** (2,4 dtk + 0,45 dtk memudar): sekali per sesi (`sessionStorage`), tombol *Lewati* dan tombol Esc, dilewati penuh bila `prefers-reduced-motion`. Keputusan "lewati" dibuat sebelum paint oleh skrip kecil di `login/page.tsx` agar tidak berkedip.
- **Transisi halaman**: `template.tsx` memberi fade-up singkat (0,5 dtk) pada konten setiap navigasi.
- **Staggered reveal**: hanya kartu KPI dan panel dashboard (`style="--i:N"`, jeda 70 ms per item); batang grafik tumbuh bertahap (jeda 22 ms, maksimal 20 batang).
- **Micro-interaction**: hover kartu terangkat 2 px, tombol `active:scale-[0.98]`, ikon menu membesar sedikit saat hover, sidebar menciut dengan transisi lebar 300 ms.
- **Reduced motion**: satu aturan global di `globals.css` mematikan semua animasi dan transisi.

## Cetak

Struk (`/kasir/riwayat/[id]`): saat dicetak sidebar, header, banner, dan tombol disembunyikan (`.no-print`); lebar struk dibatasi **80 mm** (`.struk`); header memakai teks nama toko karena latar gradien logo tidak ikut tercetak. Untuk printer termal, pilih kertas 80 mm di dialog cetak.

## Aksesibilitas

- Kontras teks memenuhi WCAG 2.1 AA; pemeriksaan axe-core pada halaman login, dashboard, kasir, inventori, pelanggan, laporan, dan struk: **0 pelanggaran**.
- Fokus terlihat (`:focus-visible`), navigasi `aria-current="page"`, drawer `role="dialog"`, grup metode bayar `role="radiogroup"`, target sentuh ≥ 44 px di seluruh alur pembeli.

## Menambah halaman baru

1. Bungkus judul dengan `PageHeader`; isi dengan `Card`/`Table`; gunakan `Badge` untuk status, bukan kelas warna manual.
2. Tabel kosong: `BarisKosong`; blok kosong: `EmptyState`.
3. Tombol dan input: kelas dari `ui.tsx` (jangan menulis ulang `rounded border …`).
4. Warna hanya lewat token (`brand-*`, `mint-*`, `navy-*`, `ink-*`, `slate-*`), bukan hex (pengecualian: palet donat dan sparkline di `grafik.tsx`).
5. Tambahkan item menu di `src/lib/roles.ts` (akses) **dan** pemetaan kelompok/ikon di `src/lib/nav.ts`; tes `nav.test.ts` memastikan tidak ada item menu yang hilang.
6. Bila halaman lambat, tambahkan `loading.tsx` dengan `SkeletonHalaman`.
