import type { HasilAnalitik } from '@/lib/analitik'
import { formatRupiah } from '@/lib/format'

/**
 * Layanan AI Business Intelligence — 100% Edge / Cloudflare Workers compatible
 * (hanya menggunakan Web Standard `fetch()` + `AbortController`, tanpa SDK Node native).
 *
 * Mendukung:
 * - Gemini API (`GEMINI_API_KEY`)
 * - OpenAI-compatible API (`OPENAI_API_KEY`, opsional `OPENAI_BASE_URL` untuk Groq/OpenRouter/CF AI Gateway)
 * - Fallback rule-based deterministik yang tetap akurat saat API key tidak tersedia atau timeout.
 */

export type ModeAiAnalitik = 'ringkasan' | 'tanya'

export type ResponsAiAnalitik = {
  sumber: 'ai' | 'rule-based'
  provider: string
  ringkasanEksekutif: string
  rekomendasiUtama: string[]
  jawaban?: string
  catatanFallback?: string
}

export type KonfigAi = {
  provider: 'gemini' | 'openai' | 'none'
  apiKey: string
  model: string
  baseUrl?: string
}

export function bacaKonfigAi(): KonfigAi {
  const pref = (process.env.AI_PROVIDER ?? 'auto').trim().toLowerCase()
  const geminiKey = (process.env.GEMINI_API_KEY ?? '').trim()
  const openaiKey = (process.env.OPENAI_API_KEY ?? '').trim()

  if (pref === 'none') return { provider: 'none', apiKey: '', model: '' }

  if ((pref === 'gemini' || pref === 'auto') && geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      model: (process.env.GEMINI_MODEL ?? 'gemini-2.5-flash').trim(),
    }
  }

  if ((pref === 'openai' || pref === 'auto') && openaiKey) {
    return {
      provider: 'openai',
      apiKey: openaiKey,
      model: (process.env.OPENAI_MODEL ?? 'gpt-4o-mini').trim(),
      baseUrl: (process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').trim().replace(/\/+$/, ''),
    }
  }

  return { provider: 'none', apiKey: '', model: '' }
}

/** Ringkas konteks agregasi agar hemat token dan tidak pernah mengirim PII pelanggan ke LLM eksternal. */
export function bangunKonteksTeragregasi(hasil: HasilAnalitik) {
  return {
    toko: 'Toko Asri Frozen Food',
    periode: `${hasil.rentang.dari} s/d ${hasil.rentang.sampai} (${hasil.rentang.jumlahHari} hari WIB)`,
    ringkasan: {
      penjualan: hasil.ringkasan.penjualan,
      labaKotor: hasil.ringkasan.labaKotor,
      marginPct: hasil.ringkasan.marginPct,
      transaksi: hasil.ringkasan.transaksi,
      rataTransaksi: hasil.ringkasan.rataTransaksi,
      kerugianStok: hasil.ringkasan.kerugianStok,
      perubahanPenjualanPct: hasil.ringkasan.perubahanPenjualanPct,
      porsiMemberPct: hasil.ringkasan.porsiMemberPct,
      produkStokKritis: hasil.ringkasan.produkStokKritis,
    },
    topProduk: hasil.deskriptif.produkTerlaris.slice(0, 5).map((p) => ({
      nama: p.nama,
      qty: p.qtyTerjual,
      omzet: p.penjualan,
      marginPct: p.marginPct,
      stokLayak: p.stokLayak,
    })),
    slowMoving: hasil.deskriptif.produkLambat.slice(0, 5).map((p) => ({
      nama: p.nama,
      qty: p.qtyTerjual,
      stokLayak: p.stokLayak,
      nilaiMengendap: p.nilaiStokMengendap,
      hariKeExpiry: p.hariKeExpiryTerdekat,
    })),
    waktuRamai: {
      hariTersibuk: hasil.deskriptif.hariTersibuk?.label ?? null,
      slotTersibuk: hasil.deskriptif.slotTersibuk
        ? `${hasil.deskriptif.slotTersibuk.label} (${hasil.deskriptif.slotTersibuk.rentang} WIB)`
        : null,
    },
    diagnostik: {
      statusTren: hasil.diagnostik.statusTren,
      ringkasanUtama: hasil.diagnostik.ringkasanUtama,
      faktor: hasil.diagnostik.faktor.map((f) => `${f.judul} (${f.buktiAngka})`),
    },
    prediksi: {
      proyeksi7Hari: hasil.prediktif.ringkasanProyeksi.total7Hari,
      proyeksi30Hari: hasil.prediktif.ringkasanProyeksi.total30Hari,
      arahTren: hasil.prediktif.ringkasanProyeksi.arahTren,
      restockPrioritas: hasil.preskriptif.daftarRestockSegera.slice(0, 5).map((p) => ({
        nama: p.nama,
        stok: p.stokLayak,
        daysOfCover: p.daysOfCover,
        saranRestock: p.saranRestockQty,
      })),
    },
  }
}

/** Fallback rule-based deterministik yang menjawab pertanyaan & menyusun ringkasan eksekutif akurat dari angka riil. */
export function buatFallbackRuleBased(
  hasil: HasilAnalitik,
  mode: ModeAiAnalitik,
  pertanyaan?: string,
  catatanFallback?: string,
): ResponsAiAnalitik {
  const { ringkasan, deskriptif, diagnostik, prediktif, preskriptif, rentang } = hasil
  const top1 = deskriptif.produkTerlaris[0]
  const restock1 = preskriptif.daftarRestockSegera[0]
  const promo1 = preskriptif.daftarPromoSlowMoving[0]

  const trenTeks =
    ringkasan.perubahanPenjualanPct !== null
      ? `${ringkasan.perubahanPenjualanPct >= 0 ? 'naik' : 'turun'} ${Math.abs(ringkasan.perubahanPenjualanPct)}% dibanding periode sebelumnya`
      : 'menjadi baseline periode berjalan'

  const ringkasanEksekutif =
    ringkasan.transaksi === 0
      ? `Pada periode ${rentang.dari} s/d ${rentang.sampai} belum tercatat transaksi penjualan. Saat ini tersedia ${ringkasan.jumlahProdukAktif} SKU aktif dengan ${ringkasan.produkStokKritis} SKU berada pada status stok kritis.`
      : `Selama ${rentang.jumlahHari} hari terakhir (${rentang.dari} s/d ${rentang.sampai}), Toko Asri Frozen Food membukukan penjualan ${formatRupiah(ringkasan.penjualan)} (${ringkasan.transaksi} transaksi, ${trenTeks}) dengan laba kotor ${formatRupiah(ringkasan.labaKotor)} (margin ${ringkasan.marginPct}%). ` +
        `${top1 ? `Kontributor tertinggi adalah ${top1.nama} (${top1.qtyTerjual} ${top1.satuan}, ${formatRupiah(top1.penjualan)}). ` : ''}` +
        `Proyeksi 7 hari ke depan diperkirakan mencapai ${formatRupiah(prediktif.ringkasanProyeksi.total7Hari)} (${formatRupiah(prediktif.ringkasanProyeksi.total30Hari)} dalam 30 hari).`

  const rekomendasiUtama = preskriptif.rekomendasi.slice(0, 4).map((r) => `${r.judul} — ${r.langkah[0] ?? r.alasan}`)
  if (rekomendasiUtama.length === 0) {
    rekomendasiUtama.push('Pertahankan pemantauan stok harian dan rotasi FEFO untuk menjaga ketersediaan produk beku.')
  }

  let jawaban: string | undefined
  if (mode === 'tanya') {
    const q = (pertanyaan ?? '').toLowerCase()
    if (/restock|habis|stok|pesan|order|kritis/.test(q)) {
      if (preskriptif.daftarRestockSegera.length === 0) {
        jawaban = 'Saat ini tidak ada SKU pada status kritis/waspada yang perlu segera dipesan. Seluruh produk aktif berada di atas reorder point.'
      } else {
        const list = preskriptif.daftarRestockSegera
          .slice(0, 4)
          .map(
            (p) =>
              `• ${p.nama}: sisa ${p.stokLayak} ${p.satuan}${p.daysOfCover !== null ? ` (estimasi habis ${p.daysOfCover} hari)` : ''}, sarankan pesan ${p.saranRestockQty} ${p.satuan} (${formatRupiah(p.estimasiBiayaRestock)}).`,
          )
          .join('\n')
        jawaban = `Terdapat ${preskriptif.daftarRestockSegera.length} SKU yang perlu segera di-restock:\n${list}`
      }
    } else if (/turun|naik|kenapa|mengapa|penyebab|margin|rugi/.test(q)) {
      const fList = diagnostik.faktor
        .slice(0, 3)
        .map((f) => `• ${f.judul}: ${f.ringkasan} (${f.buktiAngka})`)
        .join('\n')
      jawaban = `${diagnostik.ringkasanUtama}\n\nFaktor utama:\n${fList}`
    } else if (/promo|lambat|slow|kedaluwarsa|expir|bundling|diskon/.test(q)) {
      if (preskriptif.daftarPromoSlowMoving.length === 0) {
        jawaban = 'Tidak ada SKU slow-moving berisiko atau batch mendekati kedaluwarsa (≤14 hari) yang memerlukan promo darurat saat ini.'
      } else {
        const pList = preskriptif.daftarPromoSlowMoving
          .slice(0, 4)
          .map(
            (p) =>
              `• ${p.nama} (stok ${p.stokLayak}, terjual ${p.terjual}${p.hariKeExpiryTerdekat !== null ? `, expiry ${p.hariKeExpiryTerdekat} hari` : ''}): saran diskon ${p.saranDiskonPct}% — ${p.strategi}`,
          )
          .join('\n')
        jawaban = `Rekomendasi promo & clearance untuk produk lambat / dekat kedaluwarsa:\n${pList}`
      }
    } else if (/ramai|sibuk|jam|hari|kapan|jadwal/.test(q)) {
      const hari = deskriptif.hariTersibuk
      const slot = deskriptif.slotTersibuk
      jawaban =
        hari && slot
          ? `Periode paling ramai adalah hari ${hari.label} (${hari.transaksi} transaksi, ${formatRupiah(hari.penjualan)}) dan jam sibuk ${slot.label} (${slot.rentang} WIB, ${slot.transaksi} transaksi). Disarankan mengisi ulang freezer display sebelum ${hari.label} pukul ${slot.rentang.split('–')[0]}:00 WIB.`
          : 'Belum cukup data transaksi untuk menentukan jam dan hari tersibuk.'
    } else if (/proyeksi|prediksi|forecast|depan|besok|minggu|bulan/.test(q)) {
      jawaban = `Berdasarkan tren historis dan pola hari-dalam-seminggu, proyeksi omzet 7 hari ke depan adalah ${formatRupiah(prediktif.ringkasanProyeksi.total7Hari)}, 14 hari ${formatRupiah(prediktif.ringkasanProyeksi.total14Hari)}, dan 30 hari ${formatRupiah(prediktif.ringkasanProyeksi.total30Hari)} (arah tren: ${prediktif.ringkasanProyeksi.arahTren}).`
    } else {
      jawaban =
        `${ringkasanEksekutif}\n\nPrioritas tindakan saat ini: ` +
        `${restock1 ? `restock ${restock1.nama} (${restock1.saranRestockQty} ${restock1.satuan})` : 'stok inti aman'}` +
        `${promo1 ? `, serta promo/clearance untuk ${promo1.nama} (diskon saran ${promo1.saranDiskonPct}%).` : '.'}`
    }
  }

  return {
    sumber: 'rule-based',
    provider: 'Analitik Deterministik (Fallback)',
    ringkasanEksekutif,
    rekomendasiUtama,
    jawaban,
    catatanFallback,
  }
}

async function panggilGemini(konfig: KonfigAi, systemPrompt: string, userPrompt: string): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(konfig.model)}:generateContent?key=${encodeURIComponent(konfig.apiKey)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    })
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`)
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) throw new Error('Respons Gemini kosong')
    return text
  } finally {
    clearTimeout(timer)
  }
}

async function panggilOpenAi(konfig: KonfigAi, systemPrompt: string, userPrompt: string): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  try {
    const res = await fetch(`${konfig.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${konfig.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: konfig.model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`)
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const text = data.choices?.[0]?.message?.content
    if (!text) throw new Error('Respons OpenAI kosong')
    return text
  } finally {
    clearTimeout(timer)
  }
}

export async function hasilkanInsightAi(
  hasil: HasilAnalitik,
  mode: ModeAiAnalitik,
  pertanyaan?: string,
): Promise<ResponsAiAnalitik> {
  const konfig = bacaKonfigAi()
  if (konfig.provider === 'none') {
    return buatFallbackRuleBased(
      hasil,
      mode,
      pertanyaan,
      'API key AI belum dikonfigurasi (GEMINI_API_KEY / OPENAI_API_KEY). Menampilkan analisis rule-based deterministik.',
    )
  }

  const konteks = bangunKonteksTeragregasi(hasil)
  const systemPrompt =
    'Kamu adalah Analis Bisnis & Supply Chain Senior untuk Toko Asri Frozen Food. ' +
    'Jawab HANYA dalam JSON valid berbahasa Indonesia dengan kunci: ' +
    '{"ringkasanEksekutif": string, "rekomendasiUtama": string[], "jawaban": string}. ' +
    'Gunakan angka riil dari konteks, hindari mengarang angka, dan buat rekomendasi singkat, konkret, serta mudah dieksekusi pemilik toko.'

  const userPrompt =
    mode === 'tanya' && pertanyaan?.trim()
      ? `Data analitik teragregasi:\n${JSON.stringify(konteks)}\n\nPertanyaan pemilik toko: ${pertanyaan.trim()}`
      : `Data analitik teragregasi:\n${JSON.stringify(konteks)}\n\nBuat ringkasan eksekutif (3-4 kalimat) dan 4 rekomendasi tindakan preskriptif terprioritas.`

  try {
    const raw =
      konfig.provider === 'gemini'
        ? await panggilGemini(konfig, systemPrompt, userPrompt)
        : await panggilOpenAi(konfig, systemPrompt, userPrompt)

    const parsed = JSON.parse(raw) as {
      ringkasanEksekutif?: string
      rekomendasiUtama?: unknown
      jawaban?: string
    }

    const fallback = buatFallbackRuleBased(hasil, mode, pertanyaan)
    const rekomendasiUtama = Array.isArray(parsed.rekomendasiUtama)
      ? parsed.rekomendasiUtama.map((x) => String(x)).filter(Boolean).slice(0, 5)
      : fallback.rekomendasiUtama

    return {
      sumber: 'ai',
      provider: `${konfig.provider.toUpperCase()} (${konfig.model})`,
      ringkasanEksekutif: parsed.ringkasanEksekutif?.trim() || fallback.ringkasanEksekutif,
      rekomendasiUtama: rekomendasiUtama.length > 0 ? rekomendasiUtama : fallback.rekomendasiUtama,
      jawaban: mode === 'tanya' ? parsed.jawaban?.trim() || fallback.jawaban : undefined,
    }
  } catch (err) {
    const pesan = err instanceof Error ? err.message : 'Koneksi AI gagal'
    return buatFallbackRuleBased(
      hasil,
      mode,
      pertanyaan,
      `Provider AI (${konfig.provider}) tidak merespons (${pesan}). Beralih otomatis ke analisis rule-based.`,
    )
  }
}
