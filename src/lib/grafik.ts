// Batas atas sumbu Y yang "bulat" (1, 1,5, 2, 2,5, 3, 4, 5, 6, 8, 10 x 10^k) agar garis grid dan label mudah dibaca.
const LANGKAH = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

export function batasAtas(maks: number): number {
  if (!Number.isFinite(maks) || maks <= 0) return 1
  const orde = Math.pow(10, Math.floor(Math.log10(maks)))
  for (const l of LANGKAH) {
    const kandidat = Math.round(l * orde * 1e6) / 1e6
    if (kandidat >= maks) return kandidat
  }
  return orde * 10
}

// Titik-titik garis untuk grafik area/sparkline dalam kotak lebar × tinggi (y = 0 di atas).
export function titikGaris(nilai: readonly number[], lebar: number, tinggi: number, maks = Math.max(0, ...nilai)): [number, number][] {
  const n = nilai.length
  const atas = maks > 0 ? maks : 1
  return nilai.map((v, i) => [n <= 1 ? lebar / 2 : (i / (n - 1)) * lebar, tinggi - (Math.max(0, v) / atas) * tinggi])
}

// Jalur SVG halus (kurva monoton sederhana: titik kontrol di tengah horizontal) melalui titik-titik.
export function jalurHalus(titik: readonly [number, number][]): string {
  if (titik.length === 0) return ''
  const r = (x: number) => Math.round(x * 10) / 10
  let d = `M${r(titik[0][0])},${r(titik[0][1])}`
  for (let i = 1; i < titik.length; i++) {
    const [x0, y0] = titik[i - 1]
    const [x1, y1] = titik[i]
    const cx = (x0 + x1) / 2
    d += ` C${r(cx)},${r(y0)} ${r(cx)},${r(y1)} ${r(x1)},${r(y1)}`
  }
  return d
}

// Jalur area tertutup ke garis dasar (y = tinggi).
export function jalurArea(titik: readonly [number, number][], tinggi: number): string {
  if (titik.length === 0) return ''
  const r = (x: number) => Math.round(x * 10) / 10
  return `${jalurHalus(titik)} L${r(titik[titik.length - 1][0])},${tinggi} L${r(titik[0][0])},${tinggi} Z`
}

// Irisan donat: panjang busur tiap bagian (untuk stroke-dasharray) dan offset awalnya, keliling = 2πr.
export function irisanDonat(nilai: readonly number[], jariJari: number): { panjang: number; offset: number; persen: number }[] {
  const total = nilai.reduce((a, v) => a + Math.max(0, v), 0)
  const keliling = 2 * Math.PI * jariJari
  let jalan = 0
  return nilai.map((v) => {
    const porsi = total > 0 ? Math.max(0, v) / total : 0
    const hasil = { panjang: porsi * keliling, offset: -jalan * keliling, persen: Math.round(porsi * 100) }
    jalan += porsi
    return hasil
  })
}
