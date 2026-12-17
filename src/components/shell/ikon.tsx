import {
  Boxes, ChartColumn, ChartPie, ClipboardCheck, Factory, Info, LayoutDashboard, Lightbulb, Package, Receipt, ShoppingBag, ShoppingCart, Snowflake, Sparkles, Tag, Truck, Users,
  type LucideIcon,
} from 'lucide-react'

// Kunci ikon dari src/lib/nav.ts -> komponen ikon lucide.
const IKON: Record<string, LucideIcon> = {
  beranda: LayoutDashboard, kasir: ShoppingCart, pesanan: ShoppingBag, riwayat: Receipt, pelanggan: Users, segmen: ChartPie,
  inventori: Boxes, saran: Lightbulb, pembelian: Truck, penyesuaian: ClipboardCheck, produk: Tag,
  pemasok: Factory, lokasi: Snowflake, laporan: ChartColumn, analitik: Sparkles, keterbatasan: Info, default: Package,
}

export function IkonMenu({ nama, className = 'size-5' }: { nama: string; className?: string }) {
  const Komponen = IKON[nama] ?? IKON.default
  return <Komponen aria-hidden className={className} strokeWidth={1.9} />
}
