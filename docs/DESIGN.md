# Design system Toko Asri

Aplikasi internal ERP/SCM/CRM di balik login. Tampilannya mengutamakan **keterbacaan angka, kecepatan kerja, dan kenyamanan layar sentuh** dengan nuansa "cold chain": permukaan es yang bersih, teal dingin untuk aksi utama, dan aksen hangat seperlunya untuk promo/harga. Perubahan desain hanya menyentuh lapisan tampilan; logika bisnis, database, RPC, dan hak akses per peran tidak berubah.

## Prinsip

- **60-30-10**: 60% latar netral (`bg`), 30% permukaan/card (`surface`), 10% brand hanya untuk aksi utama dan penanda aktif.
- **Satu fokus per halaman**: dashboard = omzet + stok kritis; kasir = keranjang + total; detail pesanan = status + total.
- **Grid 8 pt**: jarak 8/16/24/32/40/48/64. Tailwind memakai `p-2/4/6/8/10/12/16`, `gap-2/4/6/8/10/12/16`, dan `space-y-2/4/6/8`. Hindari `p-3`, `gap-5`, `mt-7`, atau nilai arbitrer.
- **Konten**: padding 24 mobile / 32 desktop, lebar maksimal 1280, jarak antar-section 32, padding card 24 desktop / 16 mobile, jarak field form 16.
- **Shell**: sidebar 256, header 64.
- **Angka**: Rupiah, stok, qty, poin, dan tanggal memakai `tabular`; di tabel rata kanan.
- **Status tidak hanya warna**: selalu ada teks dan/atau ikon.

## Token (`src/app/globals.css`, blok `@theme`)

| Token | Fungsi |
|---|---|
| `brand-50…950` | Teal/biru es. Aksi utama = `action-primary` (`brand-700`). |
| `ink-700…950` | Navy dingin untuk sidebar, hero, dan tooltip. |
| `bg`, `surface`, `surface-muted` | Latar halaman, kartu, dan permukaan sekunder. |
| `text-primary`, `text-secondary` | Teks utama dan teks pendukung (kontras ≥ 4.5:1). |
| `border` | Garis pemisah dan outline kontrol. |
| `action-primary`, `action-primary-hover`, `action-soft` | Tombol utama, hover, dan latar aksi lembut. |
| `status-success/warning/error/info` + `-soft` | Status umum. |
| `stock-available/low/out`, `batch-safe/soon/expired` | Status stok dan batch/kedaluwarsa. |
| `temp-freezer/chiller/dry` | Suhu simpan. |
| `order-pending/paid/processing/done/cancelled` | Status pesanan/PO. |
| `accent-warm` + `accent-warm-soft` | Aksen hangat terbatas untuk promo/harga. |
| `mint-50/100/600/700` | Alias positif yang masih dipakai halaman lama. |
| `slate-500`, `slate-400` | Dioverride lebih gelap agar lolos WCAG AA di atas `bg`/`surface`. |
| `radius-card` | `1rem`; card/tabel `rounded-2xl`, kontrol `rounded-xl`, badge `rounded-lg`, chip `rounded-full`. |
| `shadow-card`, `shadow-pop`, `shadow-glow` | Dua level elevasi (card dan popup) plus cincin fokus input. |

### Tipografi

Satu keluarga font: **Plus Jakarta Sans** melalui `next/font`, di-host sendiri saat build.

| Utilitas | Ukuran / line-height / weight | Pemakaian |
|---|---|---|
| `text-display` | 32/40 Bold | Angka utama dashboard, hero login |
| `text-h1` | 24/32 Bold | Judul halaman |
| `text-h2` | 20/28 SemiBold | Judul section |
| `text-title` | 16/24 SemiBold | Judul card, nama item |
| `text-body` | 16/24 Regular | Isi utama |
| `text-body-sm` | 14/20 Regular | Isi tabel dan keterangan |
| `text-caption` | 12/16 Medium | Label kecil, badge, metadata |
| `text-label` | 14/20 SemiBold | Label form dan tombol |

Line-height selalu kelipatan 4. Maksimal dua weight per komponen. Teks rata kiri, kecuali angka di tabel.

## Komponen

| Berkas | Isi |
|---|---|
| `src/components/ui.tsx` | `Button`/`IconButton` (primary, secondary, outline, ghost, soft, danger, wa; state hover/focus/disabled/loading), `Field`, `Input`, `Select`, `Textarea`, `Alert`/`Banner`, `PageHeader`, `SectionTitle`, `Card`, `Table`, `Badge` (termasuk nada stok, batch, suhu, pesanan), `LencanaTier`, `EmptyState`, `BarisKosong`, `Skeleton`, `KpiCard`/`StatCard`, `Stat`, `Pagination`, `pilCls`, dan kelas lama (`inputCls`, `btnCls`, `btnSoftCls`, `btnGhostCls`, `btnDangerCls`, `btnWaCls`) untuk kompatibilitas. |
| `src/components/shell/app-shell.tsx` | Sidebar 256 yang dapat diciutkan (status di `localStorage`), indikator halaman aktif, header 64 berisi nama + peran, drawer mobile (Esc menutup, scroll latar dikunci), tautan "Lewati ke konten". |
| `src/lib/nav.ts` | `itemAktif`, `kelompokMenu`, `inisial`, `perluIntro` (diuji unit). Pengelompokan hanya tampilan; hak akses tetap di `src/lib/roles.ts`. |
| `src/components/logo.tsx` | Logo kristal es + wordmark. |
| `src/components/grafik.tsx` | Grafik batang harian (grid, sumbu Y bulat lewat `batasAtas`, tooltip hover/fokus). |
| `src/components/tren.tsx`, `perlu-tindakan.tsx`, `skeletons.tsx` | Chip tren, panel "Perlu tindakan", kerangka pemuatan (`loading.tsx` di `(app)/` dan `kasir/`). |

Ikon memakai **lucide-react** outline, ukuran 16 atau 20, stroke 2. Ikon dekoratif selalu `aria-hidden`.

## Bentuk dan target sentuh

- Tombol desktop 40–44, mobile 48; target sentuh minimum 44×44.
- Input 40–48, focus ring jelas (`focus-visible:ring-4` + border brand).
- Satu tombol primary per area/layar. Aksi lain secondary/outline/ghost.
- Aksi berbahaya (hapus, batalkan) memakai gaya danger dan konfirmasi.
- Card/tabel `rounded-2xl`, input/tombol `rounded-xl`, badge `rounded-lg`, chip filter `rounded-full`.
- Tabel: header sticky, hover/zebra halus, teks angka rata kanan, wrapper dapat digeser horizontal di mobile dengan petunjuk.

## Aturan gerak

Gerak dipakai hanya bila punya tujuan dan tidak serentak:

- **Opening login** (2,4 dtk + 0,45 dtk memudar): sekali per sesi (`sessionStorage`), tombol *Lewati* dan Esc, dilewati penuh bila `prefers-reduced-motion`.
- **Transisi halaman**: `template.tsx` memberi fade-up singkat (0,5 dtk) pada konten setiap navigasi.
- **Staggered reveal**: hanya kartu KPI dan panel dashboard (`style="--i:N"`, jeda 70 ms per item); batang grafik tumbuh bertahap.
- **Micro-interaction**: hover kartu terangkat halus, tombol `active:scale`, ikon menu membesar sedikit saat hover, sidebar menciut dengan transisi lebar.
- **Reduced motion**: satu aturan global di `globals.css` mematikan semua animasi dan transisi.

## Cetak

Struk (`/kasir/riwayat/[id]`): saat dicetak sidebar, header, banner, dan tombol disembunyikan (`.no-print`); lebar struk dibatasi 80 mm (`.struk`). Untuk printer termal, pilih kertas 80 mm di dialog cetak.

## Aksesibilitas

- Kontras teks memenuhi WCAG 2.1 AA; teks redup di `slate-400/500` sudah digelapkan.
- Fokus terlihat (`:focus-visible`), navigasi `aria-current="page"`, drawer `role="dialog"`, grup metode bayar `role="radiogroup"`, target sentuh minimal 44 px di mobile.
- Status selalu disertai teks/ikon, tidak mengandalkan warna.
- Empty state dan error state memakai ikon + penjelasan, bukan hanya warna.

## Menambah halaman baru

1. Bungkus judul dengan `PageHeader`; isi dengan `Card`/`Table`; gunakan `Badge` untuk status.
2. Tabel kosong: `BarisKosong`; blok kosong: `EmptyState`.
3. Tombol dan input: pakai komponen/kelas dari `ui.tsx` (jangan menulis ulang `rounded border …`).
4. Warna hanya lewat token (`brand-*`, `ink-*`, `surface`, `status-*`, `stock-*`, `batch-*`, `temp-*`, `order-*`), bukan hex.
5. Tambahkan item menu di `src/lib/roles.ts` (akses) dan pemetaan kelompok/ikon di `src/lib/nav.ts`; tes `nav.test.ts` memastikan tidak ada item menu yang hilang.
6. Bila halaman lambat, tambahkan `loading.tsx` dengan `SkeletonHalaman` atau `SkeletonPos`.
