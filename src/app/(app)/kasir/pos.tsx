'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatRupiah } from '@/lib/format'
import { kembalian, keItemCheckout, sinkronKeranjang, tambah, total, ubahQty, type BarisKeranjang } from '@/lib/pos-cart'
import { Banknote, Landmark, Minus, Plus, QrCode, Search, ShoppingCart, Trash2, UserPlus, X } from 'lucide-react'
import {
  Alert, Badge, Button, EmptyState, IconButton, LencanaTier, btnGhostCls, btnSoftCls,
  inputCls, nadaStok, pilCls,
} from '@/components/ui'
import { inisial } from '@/lib/nav'
import { poinDari } from '@/lib/loyalty'
import { saringPelanggan } from '@/lib/pelanggan'
import { bisaBayar as bolehBayar, buatPenjaga } from '@/lib/pos-guard'
import { bayar, tambahPelangganCepat, type PelangganPos } from './actions'

export type ProdukPos = { id: string; sku: string; nama: string; satuan: string; harga: number; stokLayak: number }
type Metode = 'tunai' | 'qris' | 'transfer'

// Ambang ini hanya memilih nada lencana; tidak mengubah data stok maupun aturan penjualan.
const statusStok = (p: ProdukPos): 'tersedia' | 'terbatas' | 'habis' =>
  p.stokLayak <= 0 ? 'habis' : p.stokLayak <= 10 ? 'terbatas' : 'tersedia'

export function Pos({ produk, pelanggan }: { produk: ProdukPos[]; pelanggan: PelangganPos[] }) {
  const router = useRouter()
  const [cari, setCari] = useState('')
  const [mentah, setKeranjang] = useState<BarisKeranjang[]>([])
  const [metode, setMetode] = useState<Metode>('tunai')
  const [bayarStr, setBayarStr] = useState('')
  const [memproses, setMemproses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [cariPelanggan, setCariPelanggan] = useState('')
  const [pelangganId, setPelangganId] = useState<string | null>(null)
  const [baru, setBaru] = useState<PelangganPos[]>([])        // pelanggan yang baru ditambahkan dari kasir
  const [formBaru, setFormBaru] = useState(false)
  const [menyimpanBaru, setMenyimpanBaru] = useState(false)
  const [namaBaru, setNamaBaru] = useState('')
  const [teleponBaru, setTeleponBaru] = useState('')
  const [galatBaru, setGalatBaru] = useState<string | null>(null)
  // Kunci idempoten: dibuat saat pertama kali bayar dan DIPERTAHANKAN sampai transaksi berhasil atau keranjang
  // dikosongkan. Kirim ulang (klik ganda / respons hilang) memakai kunci yang sama sehingga tidak menjadi
  // transaksi ganda; server menolak kunci yang sama bila isinya berbeda.
  const kunci = useRef<string | null>(null)

  // Keranjang turunan: selalu selaras dengan data server terbaru (setelah router.refresh() harga/stok bisa berubah).
  const keranjang = useMemo(
    () => sinkronKeranjang(mentah, produk.map((p) => ({ productId: p.id, nama: p.nama, harga: p.harga, stokLayak: p.stokLayak }))),
    [mentah, produk],
  )
  useEffect(() => { if (keranjang.length === 0) kunci.current = null }, [keranjang.length])

  const semuaPelanggan = useMemo(() => [...baru.filter((b) => !pelanggan.some((p) => p.id === b.id)), ...pelanggan], [baru, pelanggan])
  // pelanggan terpilih diselaraskan dengan data server terbaru; hilang bila sudah nonaktif
  const terpilih = semuaPelanggan.find((p) => p.id === pelangganId) ?? null
  const hasilCari = saringPelanggan(semuaPelanggan, cariPelanggan)

  const totalBayar = total(keranjang)
  const jumlahBayar = metode === 'tunai' ? Number(bayarStr || 0) : totalBayar
  const kemb = kembalian(totalBayar, jumlahBayar)
  // pelanggan yang dipilih sudah tidak tersedia (mis. dinonaktifkan): blokir bayar sampai dipilih ulang atau memilih tamu
  const pelangganHilang = pelangganId !== null && terpilih === null
  const bisaBayar = bolehBayar({ jumlahItem: keranjang.length, memproses, kembalian: kemb, pelangganHilang })

  const q = cari.trim().toLowerCase()
  const tampil = produk.filter((p) => !q || p.nama.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
  const qtyDiKeranjang = (id: string) => keranjang.find((b) => b.productId === id)?.qty ?? 0

  function kunciUntuk(): string {
    if (!kunci.current) kunci.current = crypto.randomUUID()
    return kunci.current
  }

  // Penjaga klik ganda (tidak bergantung pada render ulang); hanya dipanggil dari event handler.
  const [penjagaBayar] = useState(buatPenjaga)
  const [penjagaSimpanBaru] = useState(buatPenjaga)

  function kosongkan() {
    setKeranjang([])
    setBayarStr('')
    setGalat(null)
    setPelangganId(null)
    kunci.current = null
    setMemproses(false)
    penjagaBayar.lepas()   // buka kunci setelah sukses bila kasir memilih tetap di halaman ini
  }

  async function simpanPelangganBaru() {
    setGalatBaru(null)
    setMenyimpanBaru(true)
    try {
      const h = await tambahPelangganCepat({ nama: namaBaru, telepon: teleponBaru })
      if (h.error || !h.pelanggan) { setGalatBaru(h.error ?? 'Gagal menambah pelanggan'); return }
      setBaru((b) => [h.pelanggan!, ...b])
      setPelangganId(h.pelanggan.id)
      setFormBaru(false); setNamaBaru(''); setTeleponBaru(''); setCariPelanggan('')
    } catch {
      setGalatBaru('Koneksi bermasalah. Periksa daftar pelanggan sebelum mencoba lagi agar tidak terduplikasi.')
    } finally {
      setMenyimpanBaru(false)
    }
  }

  const jalankanBayar = () => penjagaBayar.jalankan(prosesBayar, { kunciSetelahSukses: (ok) => ok === true })
  const jalankanSimpanBaru = () => penjagaSimpanBaru.jalankan(simpanPelangganBaru)

  // Mengembalikan true bila transaksi berhasil. Pada sukses, tombol TETAP terkunci (memproses tetap true dan penjaga
  // tidak dilepas) sampai halaman struk menggantikan POS, agar klik berikutnya tidak membuat transaksi kedua.
  async function prosesBayar(): Promise<boolean> {
    if (!bisaBayar) return false
    setMemproses(true)
    setGalat(null)
    try {
      const hasil = await bayar({ items: keItemCheckout(keranjang), metode, bayar: jumlahBayar, key: kunciUntuk(), customerId: terpilih?.id ?? null })
      if (hasil.error) {
        setGalat(hasil.error.includes('Kunci transaksi')
          ? 'Transaksi dengan keranjang ini mungkin sudah tercatat. Periksa Riwayat Penjualan; jika belum ada, tekan "Kosongkan keranjang" lalu input ulang.'
          : hasil.error)
        router.refresh() // harga/stok mungkin berubah: muat ulang data produk, keranjang diselaraskan otomatis
        setMemproses(false)
        return false
      }
      kunci.current = null
      router.push(`/kasir/riwayat/${hasil.saleId}?baru=1`)
      return true
    } catch {
      setGalat('Koneksi bermasalah. Mencoba lagi dengan isi yang sama aman dari transaksi ganda; jika ragu, periksa Riwayat Penjualan dulu.')
      setMemproses(false)
      return false
    }
  }

  const jumlahItem = keranjang.reduce((a, b) => a + b.qty, 0)
  const METODE: { kode: Metode; label: string; ikon: React.ReactNode }[] = [
    { kode: 'tunai', label: 'Tunai', ikon: <Banknote aria-hidden className="size-5" /> },
    { kode: 'qris', label: 'QRIS', ikon: <QrCode aria-hidden className="size-5" /> },
    { kode: 'transfer', label: 'Transfer', ikon: <Landmark aria-hidden className="size-5" /> },
  ]

  return (
    <div className="grid items-start gap-8 pb-16 lg:grid-cols-[minmax(0,1fr)_24rem] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_28rem]">
      {/* ===== Kolom kiri: katalog produk ===== */}
      <section aria-label="Daftar produk" className="min-w-0 space-y-6">
        <div className="sticky top-16 z-20 -mx-2 bg-bg/95 px-2 py-2 backdrop-blur">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-text-secondary" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau SKU…" className={inputCls + ' h-12 !pl-12 !pr-12'} aria-label="Cari produk" />
            {cari && (
              <button type="button" onClick={() => setCari('')} aria-label="Hapus pencarian" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-text-secondary transition hover:bg-action-soft hover:text-action-primary"><X aria-hidden className="size-4" /></button>
            )}
          </div>
          <p className="mt-2 px-2 text-caption text-text-secondary">
            <span className="tabular">{tampil.length}</span> produk ditemukan · ketuk kartu untuk menambah
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {tampil.map((p) => {
            const habis = p.stokLayak <= 0
            const qty = qtyDiKeranjang(p.id)
            const penuh = qty >= p.stokLayak
            const s = statusStok(p)
            return (
              <button key={p.id} type="button" disabled={habis || penuh}
                onClick={() => setKeranjang((k) => tambah(k, { productId: p.id, nama: p.nama, harga: p.harga, stokLayak: p.stokLayak }))}
                className={`group relative flex min-w-0 flex-col gap-2 rounded-2xl border bg-surface p-4 text-left shadow-card transition duration-150 hover:-translate-y-0.5 hover:shadow-pop active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-card ${
                  qty > 0 ? 'border-action-primary ring-2 ring-action-soft' : 'border-border hover:border-brand-300'
                }`}>
                <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-action-soft text-caption font-bold text-action-primary transition group-hover:bg-brand-100">{inisial(p.nama)}</span>
                {qty > 0 && <span className="tabular animate-scale-in absolute right-2 top-2 grid min-h-6 min-w-6 place-items-center rounded-full bg-action-primary px-2 text-caption font-bold text-white">{qty}</span>}
                <span className="line-clamp-2 text-body-sm font-semibold text-text-primary">{p.nama}</span>
                <span className="tabular text-title font-bold text-action-primary">{formatRupiah(p.harga)}</span>
                <span className="mt-auto block space-y-2">
                  <span className="tabular block text-caption text-text-secondary">Stok {p.stokLayak} {p.satuan}</span>
                  <span className="flex items-center justify-between gap-2">
                    <Badge nada={nadaStok(s)}>{s === 'habis' ? 'Stok habis' : s === 'terbatas' ? 'Terbatas' : 'Tersedia'}</Badge>
                    <span className="inline-flex items-center gap-2 text-caption font-semibold text-action-primary">
                      {habis ? 'Habis' : penuh ? 'Maks' : 'Tambah'}
                      <Plus aria-hidden className="size-4" />
                    </span>
                  </span>
                </span>
              </button>
            )
          })}
          {tampil.length === 0 && (
            <div className="col-span-full">
              <EmptyState judul="Produk tidak ditemukan" teks="Coba kata kunci lain atau kosongkan kolom pencarian." ikon={<Search className="size-6" />} />
            </div>
          )}
        </div>
      </section>

      {/* ===== Kolom kanan: keranjang ===== */}
      <aside id="keranjang" aria-label="Keranjang" className="min-w-0 space-y-6 rounded-2xl border border-border bg-surface p-4 shadow-card md:p-6 lg:sticky lg:top-20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-h2 text-text-primary"><ShoppingCart aria-hidden className="size-5 text-action-primary" />Keranjang</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Badge nada={jumlahItem > 0 ? 'info' : 'netral'}><span className="tabular">{jumlahItem} item</span></Badge>
            {keranjang.length > 0 && <button type="button" onClick={kosongkan} className={btnGhostCls}>Kosongkan</button>}
          </div>
        </div>

        {/* Pelanggan */}
        <div className="space-y-4 rounded-xl bg-surface-muted p-4">
          <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Pelanggan</p>
          {terpilih ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-action-soft text-body-sm font-bold text-action-primary">{inisial(terpilih.nama)}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-body-sm font-semibold text-text-primary">{terpilih.nama}</span>
                    <LencanaTier tier={terpilih.tier} />
                  </div>
                  <p className="tabular text-caption text-text-secondary">{terpilih.poin} poin{totalBayar > 0 ? ` · transaksi ini +${poinDari(totalBayar)} poin` : ''}</p>
                </div>
              </div>
              <button type="button" className={btnGhostCls} onClick={() => setPelangganId(null)}>Ganti</button>
            </div>
          ) : (
            <>
              {pelangganHilang && (
                <Alert
                  judul="Pelanggan tidak tersedia"
                  error="Pelanggan yang dipilih sudah tidak aktif. Pilih pelanggan lain atau lanjut sebagai tamu sebelum membayar."
                  aksi={<button type="button" className={btnGhostCls} onClick={() => setPelangganId(null)}>Lanjutkan sebagai tamu</button>}
                />
              )}
              <input value={cariPelanggan} onChange={(e) => setCariPelanggan(e.target.value)} placeholder="Cari nama atau telepon… (kosong = tamu)" className={inputCls} aria-label="Cari pelanggan" />
              {hasilCari.length > 0 && (
                <ul className="scrollbar-slim max-h-60 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface">
                  {hasilCari.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => { setPelangganId(p.id); setCariPelanggan('') }} className="flex min-h-12 w-full items-center justify-between gap-4 px-4 py-2 text-left transition hover:bg-action-soft">
                        <span className="min-w-0 truncate text-body-sm text-text-primary">{p.nama}<span className="tabular ml-2 text-caption text-text-secondary">{p.telepon ?? ''}</span></span>
                        <LencanaTier tier={p.tier} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {cariPelanggan.trim() !== '' && hasilCari.length === 0 && (
                <p className="text-caption text-text-secondary">Pelanggan tidak ditemukan. Bisa didaftarkan sebagai pelanggan baru.</p>
              )}
              {!formBaru ? (
                <button type="button" className={btnGhostCls} onClick={() => { setFormBaru(true); setNamaBaru(cariPelanggan.trim()) }}>
                  <UserPlus aria-hidden className="size-4" />Daftarkan pelanggan baru
                </button>
              ) : (
                <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
                  <input value={namaBaru} onChange={(e) => setNamaBaru(e.target.value)} placeholder="Nama *" className={inputCls} aria-label="Nama pelanggan baru" />
                  <input value={teleponBaru} onChange={(e) => setTeleponBaru(e.target.value)} placeholder="Telepon / WhatsApp" inputMode="tel" className={inputCls} aria-label="Telepon pelanggan baru" />
                  <Alert judul="Pelanggan gagal disimpan" error={galatBaru ?? undefined} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="soft" onClick={jalankanSimpanBaru} loading={menyimpanBaru}>
                      {menyimpanBaru ? 'Menyimpan…' : 'Simpan pelanggan'}
                    </Button>
                    <button type="button" className={btnGhostCls} onClick={() => setFormBaru(false)}>Batal</button>
                  </div>
                </div>
              )}
              <p className="text-caption text-text-secondary">Tanpa pelanggan, transaksi dicatat sebagai tamu (tanpa poin).</p>
            </>
          )}
        </div>

        {/* Isi keranjang */}
        {keranjang.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-muted">
            <EmptyState
              judul="Keranjang masih kosong"
              teks="Ketuk produk di katalog untuk menambahkannya ke keranjang."
              ikon={<ShoppingCart className="size-6" />}
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {keranjang.map((b) => (
              <li key={b.productId} className="flex animate-fade-in flex-wrap items-center gap-4 py-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="truncate text-body-sm font-semibold text-text-primary">{b.nama}</p>
                  <p className="tabular text-caption text-text-secondary">{formatRupiah(b.harga)} × {b.qty} = <span className="font-semibold text-text-primary">{formatRupiah(b.harga * b.qty)}</span></p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center overflow-hidden rounded-xl border border-border bg-surface">
                    <button type="button" aria-label={`Kurangi ${b.nama}`} onClick={() => setKeranjang((k) => ubahQty(k, b.productId, b.qty - 1))} className="grid size-11 place-items-center text-text-secondary transition hover:bg-action-soft hover:text-action-primary active:bg-brand-100"><Minus aria-hidden className="size-4" /></button>
                    <input type="number" min={0} max={b.stokLayak} value={b.qty} aria-label={`Jumlah ${b.nama}`} onChange={(e) => setKeranjang((k) => ubahQty(k, b.productId, Number(e.target.value)))} className="tabular size-11 border-x border-border bg-surface text-center text-body-sm font-semibold text-text-primary focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                    <button type="button" aria-label={`Tambah ${b.nama}`} disabled={b.qty >= b.stokLayak} onClick={() => setKeranjang((k) => ubahQty(k, b.productId, b.qty + 1))} className="grid size-11 place-items-center text-text-secondary transition hover:bg-action-soft hover:text-action-primary disabled:opacity-40 disabled:hover:bg-transparent"><Plus aria-hidden className="size-4" /></button>
                  </div>
                  <IconButton label={`Hapus ${b.nama}`} variant="danger" onClick={() => setKeranjang((k) => ubahQty(k, b.productId, 0))}>
                    <Trash2 aria-hidden className="size-4" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Ringkasan */}
        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-4 text-body-sm">
            <span className="text-text-secondary">Subtotal</span>
            <span className="tabular font-semibold text-text-primary">{formatRupiah(totalBayar)}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-body-sm">
            <span className="text-text-secondary">Poin</span>
            <span className="tabular font-semibold text-action-primary">{terpilih ? `+${poinDari(totalBayar)} poin` : 'Tamu · tanpa poin'}</span>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
            <span className="text-label text-text-secondary">Total bayar</span>
            <span className="tabular text-display font-bold text-text-primary">{formatRupiah(totalBayar)}</span>
          </div>
        </div>

        {/* Metode bayar */}
        <div role="radiogroup" aria-label="Metode pembayaran" className="grid grid-cols-3 gap-2">
          {METODE.map((m) => (
            <button key={m.kode} type="button" role="radio" aria-checked={metode === m.kode} onClick={() => setMetode(m.kode)}
              className={pilCls(metode === m.kode) + ' !min-h-11 w-full !justify-center !gap-2 !px-2'}>
              {m.ikon}<span>{m.label}</span>
            </button>
          ))}
        </div>

        {metode === 'tunai' ? (
          <div className="space-y-4">
            <label className="block space-y-2 text-label text-text-primary">
              <span>Uang diterima (Rp)</span>
              <input type="number" inputMode="numeric" min={0} step={500} value={bayarStr} onChange={(e) => setBayarStr(e.target.value)} className={inputCls + ' tabular !text-right !text-title font-semibold'} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSoftCls} onClick={() => setBayarStr(String(totalBayar))}>Uang pas</button>
              {[20000, 50000, 100000].map((n) => <button key={n} type="button" className={btnSoftCls} onClick={() => setBayarStr(String(n))}>{formatRupiah(n)}</button>)}
            </div>
            <div className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-4 text-body-sm ${
              kemb === null ? 'border-status-error/25 bg-status-error-soft text-status-error' : 'border-status-success/25 bg-status-success-soft text-status-success'
            }`}>
              <span className="font-semibold">Kembalian</span>
              <span className="tabular !text-title font-bold">{kemb === null ? 'Uang kurang' : formatRupiah(kemb)}</span>
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-surface-muted px-4 py-4 text-body-sm text-text-secondary">Pembayaran {metode} dicatat sebesar total belanja.</p>
        )}

        {galat && <Alert judul="Pembayaran gagal" error={galat} />}
        <Button type="button" onClick={jalankanBayar} disabled={!bisaBayar} loading={memproses} size="lg" className="w-full">
          {memproses ? 'Memproses pembayaran…' : `Bayar ${formatRupiah(totalBayar)}`}
        </Button>
      </aside>

      {/* Pintasan mobile ke panel keranjang di bawah katalog */}
      {keranjang.length > 0 && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 p-2 shadow-pop backdrop-blur lg:hidden">
          <a href="#keranjang" className="flex min-h-12 items-center justify-between gap-4 rounded-xl bg-action-soft px-4 text-body-sm font-semibold text-action-primary active:scale-[0.99]">
            <span className="tabular">{jumlahItem} item</span>
            <span className="tabular font-bold">{formatRupiah(totalBayar)} · Lihat keranjang</span>
          </a>
        </div>
      )}
    </div>
  )
}
