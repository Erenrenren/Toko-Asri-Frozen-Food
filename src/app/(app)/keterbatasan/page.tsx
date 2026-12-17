import Link from 'next/link'
import { ArrowLeft, Info, Rocket, ShieldCheck, Thermometer } from 'lucide-react'
import { Badge, Card, PageHeader, btnGhostCls } from '@/components/ui'
import { KETERBATASAN_SISTEM, PENGEMBANGAN_LANJUT } from '@/lib/keterbatasan'

export default function KeterbatasanDanPengembanganPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Keterbatasan dan Pengembangan Lanjut"
        subtitle="Batasan cakupan sistem Toko Asri Frozen Food saat ini serta peta jalan pengembangan berikutnya."
      >
        <Link href="/" className={btnGhostCls}>
          <ArrowLeft className="size-3.5" /> Kembali ke Beranda
        </Link>
      </PageHeader>

      {/* Sorotan Utama Konteks Satu Toko & Sensor Suhu */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-amber-200/80 bg-amber-50/40">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <Thermometer className="size-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Informasi Suhu Masih Data Referensi</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Aplikasi belum terhubung ke sensor suhu IoT atau sensor fisik real-time. Rentang suhu pada menu{' '}
                <Link href="/gudang/lokasi" className="font-semibold text-brand-700 hover:underline">
                  Lokasi Simpan
                </Link>{' '}
                merupakan acuan referensi yang diinput manual.
              </p>
            </div>
          </div>
        </Card>

        <Card className="border-brand-200/80 bg-brand-50/40">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Fokus Operasional Satu Toko</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Seluruh modul ERP, SCM, CRM, Pembeli, dan Analitik AI difokuskan untuk satu toko (Toko Asri Frozen Food)
                tanpa fitur multi-tenant maupun penagihan langganan SaaS.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Bagian 1: Keterbatasan Sistem */}
      <section aria-labelledby="judul-keterbatasan" className="space-y-3">
        <div className="flex items-center gap-2">
          <Info aria-hidden className="size-5 text-amber-600" />
          <h2 id="judul-keterbatasan" className="text-lg font-bold text-slate-900">
            Keterbatasan Sistem Saat Ini
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {KETERBATASAN_SISTEM.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between gap-2.5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Badge nada="peringatan">{item.label}</Badge>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{item.judul}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.deskripsi}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Bagian 2: Pengembangan Lanjut */}
      <section aria-labelledby="judul-pengembangan" className="space-y-3">
        <div className="flex items-center gap-2">
          <Rocket aria-hidden className="size-5 text-brand-600" />
          <h2 id="judul-pengembangan" className="text-lg font-bold text-slate-900">
            Rencana Pengembangan Lanjut
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {PENGEMBANGAN_LANJUT.map((item, idx) => (
            <Card key={item.id} className="flex flex-col justify-between gap-2.5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Badge nada={idx === 0 ? 'info' : 'sukses'}>{item.target}</Badge>
                  <span className="tabular text-[11px] font-medium text-slate-400">Tahap Lanjut #{idx + 1}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{item.judul}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.deskripsi}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
