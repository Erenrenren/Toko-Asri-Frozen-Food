import { Boxes, Receipt, Users } from 'lucide-react'
import { Logo } from '@/components/logo'
import { IntroLogin } from './intro'
import { FormMasuk } from './form-masuk'

// Dijalankan sebelum paint: bila intro sudah tampil di sesi ini atau gerak dikurangi, sembunyikan overlay agar tidak berkedip.
// (Aturan yang sama dengan perluIntro() di src/lib/nav.ts, yang diuji unit.)
const SKRIP_INTRO =
  "try{if(sessionStorage.getItem('asri.intro')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){}"

const FITUR = [
  { ikon: Boxes, judul: 'Stok per batch', teks: 'Kedaluwarsa dan lokasi simpan tercatat per batch, FEFO otomatis.' },
  { ikon: Receipt, judul: 'Kasir yang cepat', teks: 'Transaksi, struk, dan laporan laba dalam satu alur.' },
  { ikon: Users, judul: 'Pelanggan terhubung', teks: 'Poin, tier, dan segmentasi dari setiap penjualan.' },
]

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKRIP_INTRO }} />
      <IntroLogin />
      <main className="grid min-h-screen bg-bg lg:grid-cols-2">
        {/* Panel brand (desktop) */}
        <section className="relative hidden overflow-hidden bg-gradient-to-br from-ink-950 via-ink-900 to-brand-900 p-8 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-400/20 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-brand-600/20 blur-3xl" />
          <Logo ukuran={44} terang />
          <div className="relative max-w-lg">
            <p className="text-caption font-semibold uppercase tracking-[0.14em] text-brand-200">Fresh Quality, Frozen Convenience</p>
            <h2 className="mt-4 text-display font-bold leading-tight tracking-tight text-white">Satu sistem untuk seluruh toko frozen food Anda.</h2>
            <p className="mt-4 text-body-sm text-white/75">ERP, SCM, dan CRM yang terhubung: dari barang masuk, penjualan, hingga hubungan dengan pelanggan.</p>
            <ul className="mt-8 space-y-6">
              {FITUR.map((f) => (
                <li key={f.judul} className="flex items-start gap-4">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-200 ring-1 ring-white/15"><f.ikon className="size-5" /></span>
                  <span><span className="block text-title font-semibold text-white">{f.judul}</span><span className="mt-1 block text-body-sm text-white/70">{f.teks}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-caption text-white/60">Aplikasi internal Toko Asri</p>
        </section>

        {/* Formulir */}
        <section className="flex items-center justify-center bg-bg px-6 py-12 md:px-8">
          <div className="w-full max-w-md animate-fade-up">
            <div className="mb-8 lg:hidden"><Logo ukuran={44} /></div>
            <h1 className="text-h1 font-bold text-text-primary">Selamat datang kembali</h1>
            <p className="mt-2 text-body-sm text-text-secondary">Masuk untuk mengelola toko Anda.</p>
            <div className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
              <FormMasuk galat={error} />
            </div>
            <p className="mt-6 text-center text-caption text-text-secondary">Lupa kata sandi? Hubungi pemilik toko.</p>
          </div>
        </section>
      </main>
    </>
  )
}
