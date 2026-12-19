'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ClipboardList, ShoppingBag, ShoppingCart, UserRound } from 'lucide-react'
import { useKeranjang } from './use-keranjang'

const MENU = [
  { href: '/toko', label: 'Katalog', ikon: ShoppingBag, cocok: (p: string) => p === '/toko' || p.startsWith('/toko/produk') },
  { href: '/toko/keranjang', label: 'Keranjang', ikon: ShoppingCart, cocok: (p: string) => p.startsWith('/toko/keranjang') },
  { href: '/toko/pesanan', label: 'Pesanan', ikon: ClipboardList, cocok: (p: string) => p.startsWith('/toko/pesanan') },
  { href: '/toko/akun', label: 'Akun', ikon: UserRound, cocok: (p: string) => p.startsWith('/toko/akun') },
]

// Navigasi bawah untuk layar HP: target 56px, label teks selalu tampil, halaman aktif ditandai warna + garis.
export function NavBawah() {
  const pathname = usePathname()
  const { keranjang } = useKeranjang()
  const jumlah = Object.values(keranjang).reduce((a, n) => a + n, 0)
  return (
    <nav aria-label="Navigasi pembeli" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden">
      <ul className="grid grid-cols-4">
        {MENU.map(({ href, label, ikon: Ikon, cocok }) => {
          const aktif = cocok(pathname)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? 'page' : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${aktif ? 'text-brand-800' : 'text-slate-600'}`}
              >
                {aktif && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand-700" />}
                <span className="relative">
                  <Ikon aria-hidden className="size-5" />
                  {href === '/toko/keranjang' && jumlah > 0 && (
                    <span className="tabular absolute -right-2.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-brand-700 px-1 text-xs font-bold leading-5 text-white">
                      {jumlah}
                      <span className="sr-only"> item</span>
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
