'use client'

import { useState } from 'react'
import { Bot, Loader2, RefreshCw, Send, Sparkles } from 'lucide-react'
import { Badge, Banner, Card, btnCls, btnGhostCls, inputCls } from '@/components/ui'
import type { ResponsAiAnalitik } from '@/lib/analitik-ai'

const PERTANYAAN_CEPAT = [
  'Produk apa yang paling rawan habis minggu ini dan berapa harus dipesan?',
  'Mengapa penjualan naik atau turun pada periode ini?',
  'Promo apa yang paling tepat untuk produk slow-moving & dekat kedaluwarsa?',
  'Kapan hari dan jam tersibuk untuk persiapan stok freezer?',
]

export function PanelAiAnalitik({
  initialInsight,
  queryParams,
}: {
  initialInsight: ResponsAiAnalitik
  queryParams: { p: string; dari?: string; sampai?: string }
}) {
  const [insight, setInsight] = useState<ResponsAiAnalitik>(initialInsight)
  const [pertanyaan, setPertanyaan] = useState('')
  const [riwayatTanya, setRiwayatTanya] = useState<Array<{ q: string; a: string; sumber: string }>>([])
  const [memuatRingkasan, setMemuatRingkasan] = useState(false)
  const [memuatTanya, setMemuatTanya] = useState(false)
  const [galat, setGalat] = useState<string | undefined>()

  async function segarkanDenganAi() {
    setMemuatRingkasan(true)
    setGalat(undefined)
    try {
      const res = await fetch('/api/analitik/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'ringkasan', ...queryParams }),
      })
      const data = (await res.json()) as ResponsAiAnalitik & { error?: string }
      if (!res.ok) {
        setGalat(data.error ?? 'Gagal memuat ringkasan AI.')
      } else {
        setInsight(data)
      }
    } catch {
      setGalat('Koneksi ke endpoint AI gagal. Periksa jaringan lalu coba lagi.')
    } finally {
      setMemuatRingkasan(false)
    }
  }

  async function kirimPertanyaan(teks: string) {
    const q = teks.trim()
    if (q.length < 3 || memuatTanya) return
    setMemuatTanya(true)
    setGalat(undefined)
    try {
      const res = await fetch('/api/analitik/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'tanya', pertanyaan: q, ...queryParams }),
      })
      const data = (await res.json()) as ResponsAiAnalitik & { error?: string }
      if (!res.ok) {
        setGalat(data.error ?? 'Gagal memproses pertanyaan.')
      } else {
        setRiwayatTanya((prev) => [
          { q, a: data.jawaban ?? data.ringkasanEksekutif, sumber: data.provider },
          ...prev.slice(0, 4),
        ])
        setPertanyaan('')
      }
    } catch {
      setGalat('Koneksi ke asisten AI gagal.')
    } finally {
      setMemuatTanya(false)
    }
  }

  return (
    <Card className="border-brand-200/80 bg-gradient-to-br from-white via-white to-brand-50/40">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-700 text-white shadow-sm">
            <Sparkles className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-slate-900">AI Business Advisor · Toko Asri</h2>
              <Badge nada={insight.sumber === 'ai' ? 'sukses' : 'info'}>
                {insight.sumber === 'ai' ? insight.provider : 'Mode Deterministik (Siap AI)'}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Ringkasan eksekutif, rekomendasi tindakan preskriptif, dan tanya-jawab instan berbasis data riil Supabase.
            </p>
          </div>
        </div>
        <button type="button" onClick={segarkanDenganAi} disabled={memuatRingkasan} className={btnGhostCls}>
          {memuatRingkasan ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          {memuatRingkasan ? 'Menganalisis...' : 'Hasilkan Insight AI'}
        </button>
      </div>

      {galat && <div className="mb-3"><Banner error={galat} /></div>}

      {/* Ringkasan Eksekutif */}
      <div className="rounded-xl border border-brand-100 bg-white/90 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-brand-700">Ringkasan Eksekutif</div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{insight.ringkasanEksekutif}</p>

        {insight.rekomendasiUtama.length > 0 && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Prioritas Aksi Disarankan</div>
            <ul className="mt-1.5 space-y-1.5 text-sm text-slate-700">
              {insight.rekomendasiUtama.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {insight.catatanFallback && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            Catatan: {insight.catatanFallback}
          </p>
        )}
      </div>

      {/* Asisten Tanya-Jawab */}
      <div className="mt-4 border-t border-slate-200/70 pt-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <Bot className="size-3.5 text-brand-600" /> Tanya Asisten Penjualan & Stok
        </div>

        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {PERTANYAAN_CEPAT.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => kirimPertanyaan(q)}
              disabled={memuatTanya}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-left text-xs text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            kirimPertanyaan(pertanyaan)
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={pertanyaan}
            onChange={(e) => setPertanyaan(e.target.value)}
            placeholder="Tanyakan kondisi penjualan, stok rawan habis, atau strategi promo..."
            className={`${inputCls} !mt-0 flex-1`}
            disabled={memuatTanya}
            maxLength={400}
          />
          <button type="submit" disabled={memuatTanya || pertanyaan.trim().length < 3} className={btnCls}>
            {memuatTanya ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Tanya
          </button>
        </form>

        {riwayatTanya.length > 0 && (
          <div className="mt-3 space-y-2.5">
            {riwayatTanya.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200/80 bg-white p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">“{item.q}”</p>
                  <span className="text-[11px] text-slate-400">{item.sumber}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-slate-700">{item.a}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}
