import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  Lightbulb,
  PackageX,
  PiggyBank,
  SearchCheck,
  TrendingUp,
} from 'lucide-react'
import { muatAnalitikDariSupabase } from '@/lib/analitik-data'
import { buatFallbackRuleBased } from '@/lib/analitik-ai'
import { type KodeRentangAnalitik } from '@/lib/analitik'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { Badge, Banner, BarisKosong, Card, KpiCard, PageHeader, Table, btnGhostCls, pilCls } from '@/components/ui'
import {
  GrafikProyeksiPenjualan,
  GrafikRankingProduk,
  GrafikStokVsKebutuhan,
  HeatmapWaktuTransaksi,
} from '@/components/analitik/charts'
import { PanelAiAnalitik } from '@/components/analitik/ai-panel'

const PILIHAN_RENTANG: { kode: Exclude<KodeRentangAnalitik, 'custom'>; label: string }[] = [
  { kode: '7-hari', label: '7 hari' },
  { kode: '30-hari', label: '30 hari' },
  { kode: '90-hari', label: '90 hari' },
]

function labelPerubahan(pct: number | null, suffix = 'vs periode sebelumnya') {
  if (pct === null) return 'Baseline awal'
  const tanda = pct >= 0 ? '+' : ''
  return `${tanda}${pct.toFixed(1).replace('.', ',')}% ${suffix}`
}

export default async function AnalitikPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; dari?: string; sampai?: string }>
}) {
  const sp = await searchParams
  const { hasil, galat } = await muatAnalitikDariSupabase(sp)
  const { rentang, ringkasan, deskriptif, diagnostik, prediktif, preskriptif } = hasil

  // Siapkan insight awal deterministik di server agar halaman cepat tampil tanpa menunggu LLM eksternal
  const initialInsight = buatFallbackRuleBased(hasil, 'ringkasan')

  const nadaDampak = {
    positif: 'sukses' as const,
    negatif: 'bahaya' as const,
    netral: 'info' as const,
  }
  const nadaPrioritas = {
    tinggi: 'bahaya' as const,
    sedang: 'peringatan' as const,
    rendah: 'info' as const,
  }
  const nadaStok = {
    kritis: 'bahaya' as const,
    waspada: 'peringatan' as const,
    overstock: 'info' as const,
    aman: 'sukses' as const,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analitik & AI (Business Intelligence)"
        subtitle={`${formatTanggal(rentang.dari)} s/d ${formatTanggal(rentang.sampai)} (${rentang.jumlahHari} hari WIB) · pembanding ${formatTanggal(rentang.bandingDari)} s/d ${formatTanggal(rentang.bandingSampai)}`}
      />

      {/* Filter Rentang Waktu */}
      <Card className="!p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {PILIHAN_RENTANG.map((item) => (
              <Link key={item.kode} href={`/analitik?p=${item.kode}`} className={pilCls(rentang.kode === item.kode)}>
                {item.label}
              </Link>
            ))}
          </div>

          <form action="/analitik" method="get" className="flex flex-wrap items-center gap-2 text-xs">
            <input type="hidden" name="p" value="custom" />
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Dari</span>
              <input
                type="date"
                name="dari"
                defaultValue={rentang.dari}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-brand-500 focus:outline-none"
                required
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Sampai</span>
              <input
                type="date"
                name="sampai"
                defaultValue={rentang.sampai}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-brand-500 focus:outline-none"
                required
              />
            </label>
            <button type="submit" className={btnGhostCls}>
              Terapkan Kustom
            </button>
          </form>
        </div>
      </Card>

      <Banner error={galat} />

      {/* Ringkasan KPI Utama */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          judul="Omzet Periode Ini"
          nilai={formatRupiah(ringkasan.penjualan)}
          ikon={<CircleDollarSign className="size-5" />}
          nada={ringkasan.perubahanPenjualanPct !== null && ringkasan.perubahanPenjualanPct < -5 ? 'bahaya' : 'info'}
          keterangan={`${ringkasan.transaksi} transaksi · ${labelPerubahan(ringkasan.perubahanPenjualanPct)}`}
          indeks={0}
        />
        <KpiCard
          judul="Laba Kotor & Margin"
          nilai={formatRupiah(ringkasan.labaKotor)}
          ikon={<PiggyBank className="size-5" />}
          nada="sukses"
          keterangan={`Margin ${ringkasan.marginPct.toFixed(1).replace('.', ',')}% · AOV ${formatRupiah(ringkasan.rataTransaksi)}`}
          indeks={1}
        />
        <KpiCard
          judul="Proyeksi 7 / 30 Hari"
          nilai={formatRupiah(prediktif.ringkasanProyeksi.total7Hari)}
          ikon={<TrendingUp className="size-5" />}
          nada={prediktif.ringkasanProyeksi.arahTren === 'turun' ? 'peringatan' : 'sukses'}
          keterangan={`30 hari: ${formatRupiah(prediktif.ringkasanProyeksi.total30Hari)} · tren ${prediktif.ringkasanProyeksi.arahTren}`}
          indeks={2}
        />
        <KpiCard
          judul="Stok Kritis & Mengendap"
          nilai={`${ringkasan.produkStokKritis} SKU kritis`}
          ikon={<PackageX className="size-5" />}
          nada={ringkasan.produkStokKritis > 0 ? 'bahaya' : 'sukses'}
          keterangan={`Modal stok lambat: ${formatRupiah(ringkasan.nilaiStokMengendap)}`}
          indeks={3}
        />
      </div>

      {/* ======================================================== */}
      {/* PILAR D (AI) — AI Business Advisor & Asisten Tanya-Jawab */}
      {/* ======================================================== */}
      <PanelAiAnalitik
        initialInsight={initialInsight}
        queryParams={{
          p: rentang.kode,
          dari: rentang.kode === 'custom' ? rentang.dari : undefined,
          sampai: rentang.kode === 'custom' ? rentang.sampai : undefined,
        }}
      />

      {/* ======================================================== */}
      {/* PILAR A — DESCRIPTIVE ANALYTICS (Apa yang Terjadi?)      */}
      {/* ======================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Activity className="size-5 text-brand-600" />
              1. Descriptive Analytics — Apa yang Terjadi?
            </h2>
            <p className="text-xs text-slate-500">
              Performa produk terlaris, produk slow-moving dengan stok mengendap, serta pola hari & jam paling ramai.
            </p>
          </div>
          {deskriptif.perMetodeBayar.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {deskriptif.perMetodeBayar.map((m) => (
                <Badge key={m.metode} nada="netral" titik={false}>
                  {m.metode.toUpperCase()}: {m.porsiPct}%
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <GrafikRankingProduk
            terlarisOmzet={deskriptif.produkTerlaris}
            terlarisQty={deskriptif.produkTerlarisQty}
          />
          <HeatmapWaktuTransaksi
            heatmap={deskriptif.heatmap}
            perHari={deskriptif.perHari}
            perSlotJam={deskriptif.perSlotJam}
            hariTersibuk={deskriptif.hariTersibuk}
            slotTersibuk={deskriptif.slotTersibuk}
          />
        </div>

        {/* Tabel Produk Slow-Moving & Stok Mengendap */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">Produk Slow-Moving & Indikator Stok Mengendap</h3>
            <span className="text-xs text-slate-500">
              Total nilai modal mengendap: <strong className="tabular text-slate-800">{formatRupiah(ringkasan.nilaiStokMengendap)}</strong>
            </span>
          </div>
          <Table head={['Produk', 'Terjual', 'Omzet', 'Stok Layak', 'Modal Mengendap', 'Kedaluwarsa Terdekat']}>
            {deskriptif.produkLambat.length === 0 && (
              <BarisKosong colSpan={6}>Tidak ada produk slow-moving pada periode ini.</BarisKosong>
            )}
            {deskriptif.produkLambat.map((p) => (
              <tr key={p.productId}>
                <td className="px-3 py-2.5">
                  <div className="font-medium text-slate-900">{p.nama}</div>
                  <div className="text-xs text-slate-400">{p.sku}</div>
                </td>
                <td className="tabular px-3 py-2.5">
                  {p.qtyTerjual} {p.satuan}
                </td>
                <td className="tabular px-3 py-2.5">{formatRupiah(p.penjualan)}</td>
                <td className="tabular px-3 py-2.5 font-medium">
                  {p.stokLayak} {p.satuan}
                </td>
                <td className="tabular px-3 py-2.5 font-semibold text-amber-700">
                  {formatRupiah(p.nilaiStokMengendap)}
                </td>
                <td className="px-3 py-2.5">
                  {p.hariKeExpiryTerdekat === null ? (
                    <Badge nada="netral">Stok 0</Badge>
                  ) : p.hariKeExpiryTerdekat <= 14 ? (
                    <Badge nada="bahaya">{p.hariKeExpiryTerdekat} hari lagi</Badge>
                  ) : p.hariKeExpiryTerdekat <= 30 ? (
                    <Badge nada="peringatan">{p.hariKeExpiryTerdekat} hari lagi</Badge>
                  ) : (
                    <Badge nada="sukses">{p.hariKeExpiryTerdekat} hari lagi</Badge>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </div>
      </section>

      {/* ======================================================== */}
      {/* PILAR B — DIAGNOSTIC ANALYTICS (Mengapa Itu Terjadi?)    */}
      {/* ======================================================== */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <SearchCheck className="size-5 text-brand-600" />
            2. Diagnostic Analytics — Mengapa Itu Terjadi?
          </h2>
          <p className="text-xs text-slate-500">
            Korelasi naik/turun penjualan dengan ketersediaan stok (stockout), margin/harga jual, kerugian batch, dan loyalitas pelanggan.
          </p>
        </div>

        <Card className="border-slate-200 bg-slate-50/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-slate-800">{diagnostik.ringkasanUtama}</div>
            <Badge nada={diagnostik.statusTren === 'naik' ? 'sukses' : diagnostik.statusTren === 'turun' ? 'bahaya' : 'info'}>
              Tren: {diagnostik.statusTren.toUpperCase()}
            </Badge>
          </div>
        </Card>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {diagnostik.faktor.map((f) => (
            <Card key={f.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Badge nada={nadaDampak[f.dampak]}>
                    {f.dampak === 'positif' ? 'Pendorong' : f.dampak === 'negatif' ? 'Penghambat' : 'Observasi'}
                  </Badge>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    Dampak {f.tingkat}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{f.judul}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.ringkasan}</p>
              </div>
              <div className="rounded-lg bg-ice px-2.5 py-1.5 text-[11px] font-semibold text-brand-800">
                {f.buktiAngka}
              </div>
            </Card>
          ))}
        </div>

        {diagnostik.korelasiStockout.length > 0 && (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <AlertTriangle className="size-4 text-red-600" />
              Risiko Kehilangan Omzet akibat Stockout / Stok Tipis
            </h3>
            <Table head={['Produk', 'Stok Layak', 'Stok Min', 'Terjual Periode', 'Laju/Hari', 'Potensi Hilang (7 Hr)']}>
              {diagnostik.korelasiStockout.map((s) => (
                <tr key={s.productId}>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{s.nama}</div>
                    <div className="text-xs text-slate-400">{s.sku}</div>
                  </td>
                  <td className="tabular px-3 py-2.5 font-semibold text-red-700">{s.stokLayak}</td>
                  <td className="tabular px-3 py-2.5">{s.minStock}</td>
                  <td className="tabular px-3 py-2.5">{s.terjualPeriode}</td>
                  <td className="tabular px-3 py-2.5">{s.rataHarian.toFixed(1)}/hr</td>
                  <td className="tabular px-3 py-2.5 font-semibold text-red-700">
                    {formatRupiah(s.estimasiKehilanganOmzet)}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* PILAR C — PREDICTIVE ANALYTICS (Apa yang Akan Terjadi?)  */}
      {/* ======================================================== */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <TrendingUp className="size-5 text-brand-600" />
            3. Predictive Analytics — Apa yang Akan Terjadi?
          </h2>
          <p className="text-xs text-slate-500">
            Proyeksi omzet 7–30 hari ke depan dan estimasi kebutuhan restock (days-of-cover & reorder point) per SKU.
          </p>
        </div>

        <GrafikProyeksiPenjualan
          harian={deskriptif.harian}
          proyeksi={prediktif.proyeksiPenjualan}
          ringkasanProyeksi={prediktif.ringkasanProyeksi}
        />

        <GrafikStokVsKebutuhan prediksiStok={prediktif.prediksiStok} />

        <div className="space-y-2">
          <h3 className="font-semibold text-slate-900">Detail Prediksi Kebutuhan Inventory per SKU</h3>
          <Table head={['Produk', 'Stok (+PO)', 'Laju/Hr', 'Days of Cover', 'ROP', 'Butuh 14 / 30 Hr', 'Saran Restock', 'Status']}>
            {prediktif.prediksiStok.length === 0 && (
              <BarisKosong colSpan={8}>Belum ada produk aktif.</BarisKosong>
            )}
            {prediktif.prediksiStok.map((p) => (
              <tr key={p.productId}>
                <td className="px-3 py-2.5">
                  <div className="font-medium text-slate-900">{p.nama}</div>
                  <div className="text-xs text-slate-400">
                    {p.sku}
                    {p.supplierNama ? ` · ${p.supplierNama}` : ''}
                  </div>
                </td>
                <td className="tabular px-3 py-2.5">
                  {p.stokLayak}
                  {p.stokDipesan > 0 ? <span className="text-brand-700"> (+{p.stokDipesan})</span> : null} {p.satuan}
                </td>
                <td className="tabular px-3 py-2.5">{p.rataHarian.toFixed(2)}</td>
                <td className="tabular px-3 py-2.5 font-semibold">
                  {p.daysOfCover !== null ? `${p.daysOfCover} hari` : '—'}
                </td>
                <td className="tabular px-3 py-2.5">{p.reorderPoint}</td>
                <td className="tabular px-3 py-2.5">
                  {p.kebutuhan14Hari} / {p.kebutuhan30Hari}
                </td>
                <td className="tabular px-3 py-2.5 font-semibold text-brand-700">
                  {p.saranRestockQty > 0 ? (
                    <div>
                      <div>
                        +{p.saranRestockQty} {p.satuan}
                      </div>
                      <div className="text-[11px] font-normal text-slate-500">{formatRupiah(p.estimasiBiayaRestock)}</div>
                    </div>
                  ) : (
                    <span className="font-normal text-slate-400">Cukup</span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <Badge nada={nadaStok[p.status]}>{p.status.toUpperCase()}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      </section>

      {/* ======================================================== */}
      {/* PILAR D — PRESCRIPTIVE ANALYTICS (Apa yang Harus Dilakukan?) */}
      {/* ======================================================== */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Lightbulb className="size-5 text-brand-600" />
            4. Prescriptive Analytics — Rekomendasi Tindakan Terprioritas
          </h2>
          <p className="text-xs text-slate-500">
            Rencana aksi konkret untuk restock, clearance FEFO/promo produk lambat, dan persiapan operasional jam sibuk.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {preskriptif.rekomendasi.map((rec) => (
            <Card key={rec.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <Badge nada={nadaPrioritas[rec.prioritas]}>Prioritas {rec.prioritas.toUpperCase()}</Badge>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {rec.kategori.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900">{rec.judul}</h3>
                <p className="mt-1 text-xs text-slate-600">{rec.alasan}</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                  {rec.langkah.map((l, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-600" />
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-xs font-medium text-mint-700">{rec.estimasiDampak}</span>
                {rec.tautan && (
                  <Link
                    href={rec.tautan}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                  >
                    {rec.labelTautan ?? 'Tindak lanjuti'}
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>

        {/* Saran Promo / Bundling Slow-Moving & Dekat Kedaluwarsa */}
        {preskriptif.daftarPromoSlowMoving.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">Saran Penyesuaian Harga / Bundling / Clearance</h3>
            <Table head={['Produk', 'Stok / Terjual', 'Harga Jual / Beli', 'Sisa Expiry', 'Saran Diskon', 'Strategi']}>
              {preskriptif.daftarPromoSlowMoving.map((item) => (
                <tr key={item.productId}>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{item.nama}</div>
                    <div className="text-xs text-slate-400">{item.sku}</div>
                  </td>
                  <td className="tabular px-3 py-2.5">
                    {item.stokLayak} stok · {item.terjual} terjual
                  </td>
                  <td className="tabular px-3 py-2.5">
                    {formatRupiah(item.hargaJual)}{' '}
                    <span className="text-xs text-slate-400">/ {formatRupiah(item.hargaBeli)}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    {item.hariKeExpiryTerdekat !== null ? (
                      <Badge nada={item.hariKeExpiryTerdekat <= 14 ? 'bahaya' : 'netral'}>
                        {item.hariKeExpiryTerdekat} hari
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="tabular px-3 py-2.5 font-semibold text-brand-700">Maks {item.saranDiskonPct}%</td>
                  <td className="max-w-xs px-3 py-2.5 text-xs text-slate-600">{item.strategi}</td>
                </tr>
              ))}
            </Table>
          </div>
        )}

        {/* Jadwal Persiapan Operasional */}
        {preskriptif.jadwalOperasional.map((j, idx) => (
          <Card key={idx} className="flex flex-wrap items-center justify-between gap-3 bg-brand-50/50">
            <div className="flex items-start gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
                <CalendarClock className="size-5" />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Jadwal Kesiapan Operasional · Puncak {j.hariPuncak} ({j.jamPuncak})
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{j.saranPersiapan}</p>
              </div>
            </div>
            <Link href="/gudang/pembelian/baru" className={btnGhostCls}>
              Buat PO Baru
            </Link>
          </Card>
        ))}
      </section>
    </div>
  )
}
