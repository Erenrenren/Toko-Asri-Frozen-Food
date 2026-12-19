import Link from 'next/link'
import Image from 'next/image'
import { CheckCircle2 } from 'lucide-react'
import { Logo } from '@/components/logo'
import { IntroLogin } from './intro'
import { FormMasuk } from './form-masuk'

// Dijalankan sebelum paint: bila intro sudah tampil di sesi ini atau gerak dikurangi, sembunyikan overlay agar tidak berkedip.
// (Aturan yang sama dengan perluIntro() di src/lib/nav.ts, yang diuji unit.)
const SKRIP_INTRO =
  "try{if(sessionStorage.getItem('asri.intro')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){}"

// Foto produk yang melayang di panel brand (ilustrasi lokal di /public/produk).
// Di HP posisinya tetap (px); di layar lebar ukurannya mengikuti tinggi area foto sehingga tidak pernah menimpa teks.
const FOTO = [
  { src: '/produk/udang-kupas.svg', cls: 'right-[-1rem] top-8 w-36 rotate-[8deg] lg:right-[6%] lg:top-[2%] lg:h-[60%] lg:w-auto' },
  { src: '/produk/es-krim-vanilla.svg', cls: 'right-28 top-20 w-28 -rotate-[7deg] lg:right-auto lg:left-[4%] lg:top-[28%] lg:h-[44%] lg:w-auto' },
  { src: '/produk/nugget-ayam.svg', cls: 'right-4 top-32 w-28 -rotate-3 lg:right-[22%] lg:top-auto lg:bottom-[2%] lg:h-[46%] lg:w-auto' },
]

const POIN = ['Stok per batch, kedaluwarsa terdekat keluar lebih dulu', 'Pesan online, ambil di toko atau diantar', 'Poin dan tier pelanggan dari setiap belanja']

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKRIP_INTRO }} />
      <IntroLogin />
      <main className="min-h-screen bg-ice lg:grid lg:grid-cols-[1.1fr_1fr]">
        {/* Panel brand: di HP jadi header melengkung, di layar lebar jadi panel kiri penuh */}
        <section className="relative h-[24rem] overflow-hidden rounded-b-[2.25rem] bg-navy-800 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:rounded-none lg:px-12 lg:py-10">
          <div aria-hidden className="absolute -left-20 top-32 size-64 rounded-full bg-sky-400/15 lg:size-[28rem]" />
          <div aria-hidden className="absolute -right-10 -top-16 size-60 rounded-full bg-sky-300/10 lg:size-[26rem]" />
          <div className="absolute inset-0 lg:relative lg:inset-auto lg:order-2 lg:my-6 lg:min-h-0 lg:flex-1">
            {FOTO.map((f) => (
              <Image
                key={f.src}
                src={f.src}
                alt=""
                aria-hidden
                width={800}
                height={600}
                unoptimized
                priority
                className={`absolute aspect-[4/3] rounded-3xl object-cover shadow-[0_24px_48px_-18px_rgb(0_0_0/0.65)] ${f.cls}`}
              />
            ))}
          </div>
          <div className="absolute left-6 top-8 lg:static lg:order-1">
            <Logo ukuran={42} terang />
          </div>
          <div className="absolute inset-x-6 bottom-8 lg:static lg:order-3">
            <span className="inline-block rounded-full bg-sky-300/15 px-3 py-1 text-xs font-bold tracking-wide text-sky-100">Fresh quality, frozen convenience</span>
            <h1 className="mt-3 text-[2rem] font-extrabold leading-[1.1] tracking-tight lg:text-[clamp(2.5rem,4.2vw,3.25rem)]">
              Frozen segar,
              <br />
              siap kapan saja.
            </h1>
            <ul className="mt-6 hidden space-y-2.5 text-[15px] text-sky-100 lg:block">
              {POIN.map((p) => (
                <li key={p} className="flex items-center gap-2.5">
                  <CheckCircle2 aria-hidden className="size-5 shrink-0 text-sky-300" /> {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Formulir */}
        <section className="flex justify-center px-4 pb-10 pt-5 lg:items-center lg:px-10 lg:py-12">
          <div className="w-full max-w-[26rem] animate-fade-up space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-[0_2px_4px_rgb(8_47_73/0.04),0_24px_48px_-24px_rgb(8_47_73/0.3)] sm:p-7">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Masuk ke akun</h2>
              <p className="mt-1 text-sm text-slate-600">Untuk pembeli dan pengelola toko.</p>
              {ok && (
                <p role="status" className="mt-4 flex items-start gap-2 rounded-2xl bg-mint-50 px-4 py-3 text-sm font-medium text-mint-700">
                  <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" /> {ok}
                </p>
              )}
              <div className="mt-5">
                <FormMasuk galat={error} />
              </div>
            </div>

            <div className="flex items-center gap-3 px-1 text-sm text-slate-600">
              <span aria-hidden className="h-px flex-1 bg-slate-300" />
              Baru di Toko Asri?
              <span aria-hidden className="h-px flex-1 bg-slate-300" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link href="/daftar" className="grid min-h-12 place-items-center rounded-2xl bg-white text-[15px] font-extrabold text-brand-800 shadow-[inset_0_0_0_1.5px_var(--color-brand-300)] transition hover:bg-brand-50">
                Daftar pembeli
              </Link>
              <Link href="/toko" className="grid min-h-12 place-items-center rounded-2xl bg-white text-[15px] font-bold text-slate-700 shadow-[inset_0_0_0_1px_#cbd5e1] transition hover:bg-slate-50">
                Lihat katalog
              </Link>
            </div>
            <p className="text-center text-sm text-slate-600">Lupa kata sandi staf? Hubungi pemilik toko.</p>
          </div>
        </section>
      </main>
    </>
  )
}
