// Kode batch baku untuk penerimaan barang: B-YYYYMMDD-NNN (tanggal WIB + nomor urut harian).
// Dengan format tetap, kode mudah diurutkan dan tidak ada lagi kode asal ketik yang berbeda-beda.
export const POLA_KODE_BATCH = /^B-(\d{8})-(\d{3})$/

export function tanggalWib(d: Date = new Date()): string {
  const bagian = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  return bagian.replaceAll('-', '')
}

// Mengembalikan `jumlah` kode berurutan setelah nomor terbesar yang sudah dipakai di tanggal itu.
export function kodeBatchBerikutnya(tanggal: string, kodeAda: readonly string[], jumlah = 1): string[] {
  let maks = 0
  for (const k of kodeAda) {
    const m = POLA_KODE_BATCH.exec(k)
    if (m && m[1] === tanggal) maks = Math.max(maks, Number(m[2]))
  }
  return Array.from({ length: jumlah }, (_, i) => `B-${tanggal}-${String(maks + i + 1).padStart(3, '0')}`)
}

export function kodeBatchValid(kode: string): boolean {
  return POLA_KODE_BATCH.test(kode)
}
