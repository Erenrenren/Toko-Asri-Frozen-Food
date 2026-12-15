import { NextResponse } from 'next/server'
import { getSessionProfile } from '@/lib/auth'
import { muatAnalitikDariSupabase } from '@/lib/analitik-data'
import { hasilkanInsightAi, type ModeAiAnalitik } from '@/lib/analitik-ai'

type BodyAi = {
  mode?: ModeAiAnalitik
  pertanyaan?: string
  p?: string
  dari?: string
  sampai?: string
}

export async function POST(request: Request) {
  const profil = await getSessionProfile()
  if (!profil) {
    return NextResponse.json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' }, { status: 401 })
  }
  if (profil.peran !== 'pemilik') {
    return NextResponse.json({ error: 'Hanya pemilik yang dapat mengakses Analitik & AI.' }, { status: 403 })
  }

  let body: BodyAi = {}
  try {
    body = (await request.json()) as BodyAi
  } catch {
    body = {}
  }

  const mode: ModeAiAnalitik = body.mode === 'tanya' ? 'tanya' : 'ringkasan'
  const pertanyaan = typeof body.pertanyaan === 'string' ? body.pertanyaan.trim().slice(0, 400) : undefined

  if (mode === 'tanya' && (!pertanyaan || pertanyaan.length < 3)) {
    return NextResponse.json({ error: 'Tuliskan pertanyaan minimal 3 karakter.' }, { status: 400 })
  }

  const { hasil, galat } = await muatAnalitikDariSupabase({
    p: typeof body.p === 'string' ? body.p : undefined,
    dari: typeof body.dari === 'string' ? body.dari : undefined,
    sampai: typeof body.sampai === 'string' ? body.sampai : undefined,
  })

  if (galat) {
    return NextResponse.json({ error: `Gagal memuat data analitik: ${galat}` }, { status: 500 })
  }

  const respons = await hasilkanInsightAi(hasil, mode, pertanyaan)
  return NextResponse.json(respons)
}
